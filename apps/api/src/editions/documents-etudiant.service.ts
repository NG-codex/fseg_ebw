// Documents de l'étudiant (F-42 « Éditer les documents étudiant ») : reçu de la faculté pour un paiement enregistré
// (É-07), certificat de scolarité de l'année (RG-54) et relevé de notes (maquette releve-notes, RG-55), d'un étudiant
// ou de tous les étudiants d'un niveau. Lecture seule : la situation financière vient du service des inscriptions
// (RG-08, RG-29, RG-42), les notes et crédits de la dernière exécution du calcul de chaque semestre (invariant 6 :
// rien n'est recalculé ici, une valeur que le moteur ne produit pas n'est pas imprimée).
// Contrôles à la demande (POST /editions) : matricule bloqué (RG-43) ; paiement annulé ; certificat seulement pour
// une inscription autorisée à composer au semestre 1 (RG-54) ; relevé seulement si les droits universitaires de
// l'année sont entièrement payés et les résultats non retenus (RG-55, invariant 14), définitif seulement quand les
// sessions de l'année sont publiées.
import { Injectable } from '@nestjs/common';
import { JeuReglesSchema, type JeuRegles, type TypeEditionDisponible } from '@fseg/contrats';
import type {
  AnneeAcademique,
  Etablissement,
  ExecutionCalcul,
  Prisma,
  Resultat,
  Session,
} from '../generated/prisma/client.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { droitsPayes, InscriptionsService, libelleFormation } from '../inscriptions/inscriptions.service.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { nomComplet } from '../resultats/resultats.outils.js';
import { echapper, formatDate, formatNombre, formatNote, type DocumentListe, type PageDocument } from './gabarits.js';

export type TypeDocumentEtudiant = Extract<
  TypeEditionDisponible,
  'RECU_PAIEMENT' | 'CERTIFICAT_SCOLARITE' | 'RELEVE_NOTES'
>;
const TYPES_DOCUMENTS = new Set<string>(['RECU_PAIEMENT', 'CERTIFICAT_SCOLARITE', 'RELEVE_NOTES']);
export const estTypeDocumentEtudiant = (type: string): type is TypeDocumentEtudiant => TYPES_DOCUMENTS.has(type);

interface ParametresReleve {
  inscription?: string;
  annee?: string;
  niveau?: string;
  specialite?: string;
}

interface Construction {
  maintenant: Date;
  reference: string | null; // « FSEG-RN-2027-0001 », ou « FSEG-PROV-2027-0001 » pour un provisoire
  etablissement: Etablissement;
}

// Sessions dont les résultats sont définitifs : le relevé définitif suit le PV définitif (publication, verrouillage).
const ETATS_PUBLIES = new Set(['PUBLIEE', 'VERROUILLEE']);
const FUSEAU = 'Africa/Douala';

const INSCRIPTION = {
  etudiant: true,
  formation: { include: { niveau: { include: { cycle: true } }, filiere: true, specialite: true, annee: true } },
  paiements: true,
  retenues: { where: { leveeLe: null } },
} satisfies Prisma.InscriptionInclude;
type InscriptionLue = Prisma.InscriptionGetPayload<{ include: typeof INSCRIPTION }>;

type Libelle = { libelle: string; libelleEn: string | null };
const intitule = (x: Libelle, langue: Langue) => (langue === 'EN' && x.libelleEn ? x.libelleEn : x.libelle);
const intituleM = (x: { intitule: string; intituleEn: string | null }, langue: Langue) =>
  langue === 'EN' && x.intituleEn ? x.intituleEn : x.intitule;
const num = (v: Prisma.Decimal | null): number | null => (v === null ? null : Number(v.toString()));
const autre = (langue: Langue): Langue => (langue === 'EN' ? 'FR' : 'EN');

// Semestre du relevé : exécution retenue (rattrapage calculé, sinon session normale) et résultats de l'inscription.
interface SemestreReleve {
  semestre: 1 | 2;
  session: Session;
  execution: ExecutionCalcul;
  resultats: Resultat[];
}

@Injectable()
export class DocumentsEtudiantService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly annees: AnneesService,
    private readonly inscriptions: InscriptionsService,
  ) {}

  // ─── contrôles à la demande ───

  async verifierDemande(
    type: TypeDocumentEtudiant,
    parametres: Record<string, unknown>,
    definitive: boolean,
  ): Promise<void> {
    if (type === 'RECU_PAIEMENT') {
      const p = await this.prisma.client.paiement.findUnique({
        where: { id: String(parametres.paiement) },
        include: { inscription: { include: { etudiant: true } } },
      });
      if (!p) throw erreurs.introuvable({ objet: 'Paiement' });
      this.nonBloque(p.inscription.etudiant);
      if (p.statut === 'ANNULE') throw erreurs.regleMetier('erreurs.editions.paiementAnnule');
      return;
    }
    if (type === 'CERTIFICAT_SCOLARITE') {
      const i = await this.inscription(String(parametres.inscription));
      this.nonBloque(i.etudiant);
      const situation = await this.inscriptions.situation(i.id);
      if (!situation.autorisations.semestre1.autorise)
        throw erreurs.regleMetier('erreurs.editions.certificatNonAutorise', {
          nom: nomComplet(i.etudiant),
          annee: i.anneeLibelle,
        });
      return;
    }
    const p = parametres as ParametresReleve;
    const retenues = await this.inscriptionsReleve(p);
    const eligibles: { inscription: InscriptionLue; semestres: SemestreReleve[] }[] = [];
    for (const i of retenues) {
      const refus = await this.refusReleve(i);
      if (!refus) eligibles.push({ inscription: i, semestres: await this.semestres(i) });
      else if (p.inscription) throw refus; // relevé d'un étudiant : la raison du refus
    }
    if (!eligibles.length) {
      const annee = await this.annees.anneeOuOuverte(p.annee);
      throw erreurs.regleMetier('erreurs.editions.releveAucunSolde', {
        niveau: p.niveau ?? '',
        annee: annee.libelle,
      });
    }
    if (definitive && eligibles.some((e) => e.semestres.some((s) => !ETATS_PUBLIES.has(s.session.etat))))
      throw erreurs.regleMetier('erreurs.editions.releveDefinitif', undefined, 'definitive');
  }

  // Raison du refus du relevé d'une inscription (RG-55), ou null : matricule bloqué, droits de l'année non soldés,
  // résultats retenus (invariant 14), aucun semestre calculé.
  private async refusReleve(i: InscriptionLue) {
    const nom = nomComplet(i.etudiant);
    if (i.etudiant.bloque)
      return erreurs.regleMetier('erreurs.editions.etudiantBloque', { matricule: i.etudiant.matricule });
    const total = (await this.regles(i)).droitsUniversitaires.total;
    const reste = Math.max(0, total - droitsPayes(i.paiements));
    if (reste > 0)
      return erreurs.regleMetier('erreurs.editions.releveDroitsNonSoldes', {
        nom,
        annee: i.anneeLibelle,
        reste: formatNombre(reste, contexteCourant()?.langue ?? 'FR'),
      });
    if (i.retenues.length) return erreurs.regleMetier('erreurs.editions.releveRetenu', { nom });
    if (!(await this.semestres(i)).length)
      return erreurs.regleMetier('erreurs.editions.releveSansResultat', { nom, annee: i.anneeLibelle });
    return null;
  }

  private nonBloque(e: { bloque: boolean; matricule: string }): void {
    if (e.bloque) throw erreurs.regleMetier('erreurs.editions.etudiantBloque', { matricule: e.matricule });
  }

  // ─── construction ───

  async construire(
    type: TypeDocumentEtudiant,
    parametres: Record<string, unknown>,
    langue: Langue,
    c: Construction,
  ): Promise<DocumentListe> {
    if (type === 'RECU_PAIEMENT') return this.recu(String(parametres.paiement), langue, c);
    if (type === 'CERTIFICAT_SCOLARITE') return this.certificat(String(parametres.inscription), langue, c);
    return this.releves(parametres as ParametresReleve, langue, c);
  }

  // Reçu de la faculté (É-07) : identité, le paiement, la situation des droits de l'année après ce paiement,
  // l'enregistrement et la certification du reçu bancaire (RG-37b) ; signature de l'établissement (É-21).
  private async recu(id: string, langue: Langue, c: Construction): Promise<DocumentListe> {
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    const p = await this.prisma.client.paiement.findUnique({
      where: { id },
      include: { inscription: { include: INSCRIPTION } },
    });
    if (!p) throw erreurs.introuvable({ objet: 'Paiement' });
    const i = p.inscription;
    const total = (await this.regles(i)).droitsUniversitaires.total;
    const paye = droitsPayes(i.paiements);
    const agent = await this.prisma.client.utilisateur.findUnique({ where: { id: p.saisiParId } });
    const etiquette = (cle: string) => t('editions.cartouche.etiquette', { libelle: t(`editions.documents.${cle}`) });
    const montant = (n: number) => formatNombre(n, langue);
    const resume = [
      t('editions.documents.recu.situation', {
        annee: i.anneeLibelle,
        paye: montant(paye),
        total: montant(total),
        reste: montant(Math.max(0, total - paye)),
      }),
      t('editions.documents.recu.enregistre', {
        date: formatDate(p.creeLe),
        agent: agent ? nomComplet({ noms: agent.nom, prenoms: agent.prenoms }) : '—',
      }),
      p.certifieLe
        ? t('editions.documents.recu.certifie', { date: formatDate(p.certifieLe), nom: p.certifieParNom ?? '—' })
        : t('editions.documents.recu.nonCertifie'),
      ...(p.annulationDemandeeLe ? [t('editions.documents.recu.annulationEnAttente')] : []),
    ];
    return {
      titre: t('editions.titres.RECU_PAIEMENT'),
      libelleType: t('editions.libelles.RECU_PAIEMENT'),
      cartouche: [
        { libelle: etiquette('matricule'), valeur: i.etudiant.matricule },
        { libelle: etiquette('nomsPrenoms'), valeur: nomComplet(i.etudiant) },
        { libelle: etiquette('formation'), valeur: libelleFormation(i.formation) },
        { libelle: etiquette('anneeAcademique'), valeur: i.anneeLibelle },
      ],
      dateEdition: t('editions.editionDu', { date: formatDate(c.maintenant) }),
      sections: [
        {
          feuille: t('editions.feuilles.liste'),
          nouvellePage: false,
          colonnes: [
            { libelle: t('editions.colonnes.nature'), type: 'texte' },
            { libelle: t('editions.colonnes.tranche'), type: 'nombre', largeur: '16mm' },
            { libelle: t('editions.colonnes.banque'), type: 'texte' },
            { libelle: t('editions.colonnes.numeroRecu'), type: 'texte' },
            { libelle: t('editions.colonnes.datePaiement'), type: 'date', largeur: '24mm' },
            { libelle: t('editions.colonnes.montant'), type: 'montant', largeur: '30mm' },
          ],
          lignes: [
            [
              t(`editions.natures.${p.nature}`),
              p.nature === 'DROITS_UNIVERSITAIRES' ? p.tranche : null,
              p.banque,
              p.numeroRecu,
              p.datePaiement,
              p.montant,
            ],
          ],
          resume,
        },
      ],
      signatures: [{ qualite: t('editions.documents.recu.signataire'), nom: null }],
    };
  }

  // Certificat de scolarité (RG-54) : texte dans la langue du document, signé par la qualité paramétrée pour ce type
  // (É-21), à défaut « Le Doyen ».
  private async certificat(id: string, langue: Langue, c: Construction): Promise<DocumentListe> {
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    const i = await this.inscription(id);
    const e = i.etudiant;
    const f = i.formation;
    const e2 = c.etablissement;
    const [signataire] = this.signataires(c.etablissement, 'CERTIFICAT_SCOLARITE');
    const qualite = langue === 'EN' ? signataire!.qualiteEn : signataire!.qualite;
    const ligne = (cle: string, valeur: string) =>
      `<p><span class="lib">${echapper(t('editions.cartouche.etiquette', { libelle: t(`editions.documents.${cle}`) }))}</span> <span class="val">${echapper(valeur)}</span></p>`;
    const parcours = f.specialite ?? f.filiere;
    const html =
      `<section class="certificat">` +
      `<div class="titre-document"><div></div><div class="centre"><h1>${echapper(t('editions.titres.CERTIFICAT_SCOLARITE'))}</h1></div><div></div></div>` +
      `<div class="corps">` +
      `<p>${echapper(t('editions.documents.certificat.soussigne', { qualite }))}</p>` +
      `<section class="identite"><div class="colonne">` +
      ligne('nomsPrenoms', nomComplet(e)) +
      ligne('neLe', t('editions.documents.dateLieu', { date: formatDate(e.dateNaissance), lieu: e.lieuNaissance })) +
      ligne('matricule', e.matricule) +
      `</div></section>` +
      `<p>${echapper(
        t('editions.documents.certificat.inscrit', {
          niveau: intitule(f.niveau, langue),
          cycle: intitule(f.niveau.cycle, langue),
          parcours: `${intitule(parcours, langue)} (${parcours.code})`,
          faculte: langue === 'EN' ? e2.nomFaculteEn : e2.nomFaculteFr,
          universite: langue === 'EN' ? e2.nomUniversiteEn : e2.nomUniversiteFr,
          annee: i.anneeLibelle,
        }),
      )}</p>` +
      `<p>${echapper(t('editions.documents.certificat.foi'))}</p>` +
      `</div>` +
      this.signature(
        signataire!,
        langue,
        t('editions.documents.faitLe', { ville: t('editions.documents.ville'), date: formatDate(c.maintenant) }),
        false,
      ) +
      `</section>`;
    return {
      titre: t('editions.titres.CERTIFICAT_SCOLARITE'),
      libelleType: t('editions.libelles.CERTIFICAT_SCOLARITE'),
      cartouche: [],
      dateEdition: t('editions.editionDu', { date: formatDate(c.maintenant) }),
      sections: [],
      pages: [{ numero: this.numero(c.reference, langue), html }],
    };
  }

  // Relevés de notes (maquette releve-notes) : un par inscription retenue, chacun sur sa page.
  private async releves(p: ParametresReleve, langue: Langue, c: Construction): Promise<DocumentListe> {
    const t = (cle: string) => traduire(cle, langue);
    const pages: PageDocument[] = [];
    const retenues = await this.inscriptionsReleve(p);
    let rang = 0;
    for (const i of retenues) {
      if (await this.refusReleve(i)) continue; // droits non soldés, résultats retenus, matricule bloqué
      rang += 1;
      const numero = c.reference && !p.inscription ? `${c.reference}-${String(rang).padStart(3, '0')}` : c.reference;
      pages.push({ numero: this.numero(numero, langue), html: await this.releve(i, langue, c) });
    }
    return {
      titre: t('editions.titres.RELEVE_NOTES'),
      libelleType: t('editions.libelles.RELEVE_NOTES'),
      cartouche: [],
      dateEdition: traduire('editions.editionDu', langue, { date: formatDate(c.maintenant) }),
      sections: [],
      pages,
    };
  }

  private async releve(i: InscriptionLue, langue: Langue, c: Construction): Promise<string> {
    const l2 = autre(langue);
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    // Libellé bilingue (Q59) : dans la langue du document, puis « / traduction » en italique.
    const bi = (cle: string, classe = 'lib') =>
      `<span class="${classe}">${echapper(t(cle))}</span> <span class="trad">/ ${echapper(traduire(cle, l2))}</span>`;
    const champ = (cle: string, valeur: string) =>
      `<p>${bi(`editions.documents.${cle}`)} : <span class="val">${echapper(valeur)}</span></p>`;
    const e = i.etudiant;
    const f = i.formation;
    const parcours = f.specialite ?? f.filiere;
    const semestres = await this.semestres(i);
    const jeu = semestres.length ? await this.jeuDe(semestres[semestres.length - 1]!.execution) : await this.regles(i);

    const tete =
      `<div class="titre-document">` +
      `<div class="griffe"><p class="qualite">${echapper(t('editions.documents.griffeDiplomes'))}</p><p class="trad">${echapper(traduire('editions.documents.griffeDiplomes', l2))}</p></div>` +
      `<div class="centre"><h1>${echapper(t('editions.titres.RELEVE_NOTES'))}</h1>` +
      `<p class="titre-en">${echapper(traduire('editions.titres.RELEVE_NOTES', l2).toLocaleUpperCase(l2 === 'EN' ? 'en-GB' : 'fr-FR'))}</p>` +
      `<p class="annee">${bi('editions.documents.anneeAcademique')} : <span class="val">${echapper(i.anneeLibelle)}</span></p></div>` +
      `<div class="griffe droite"><p class="qualite">${echapper(t('editions.documents.griffeAffaires'))}</p><p class="trad">${echapper(traduire('editions.documents.griffeAffaires', l2))}</p></div>` +
      `</div>`;
    const identite =
      `<section class="identite"><div class="colonne">` +
      champ('matricule', e.matricule) +
      champ('nomsPrenoms', nomComplet(e)) +
      `<p>${bi('editions.documents.neLe')} : <span class="val">${echapper(formatDate(e.dateNaissance))}</span> &nbsp;${bi('editions.documents.a')} : <span class="val">${echapper(e.lieuNaissance)}</span></p>` +
      `</div><div class="colonne">` +
      champ('cycle', intitule(f.niveau.cycle, langue)) +
      champ('niveau', f.niveau.code.replace(/\D/g, '') || f.niveau.code) +
      champ('specialite', `${intitule(parcours, langue)} (${parcours.code})`) +
      `</div></section>`;

    const corps: string[] = [];
    for (const semestre of [1, 2] as const) {
      const s = semestres.find((x) => x.semestre === semestre);
      corps.push(s ? await this.tableSemestre(s, langue) : this.semestreVide(semestre, langue));
    }
    const annee = semestres.flatMap((s) => s.resultats).find((r) => r.niveau === 'ANNEE');
    const creditsAnnee = semestres
      .flatMap((s) => s.resultats.filter((r) => r.niveau === 'SEMESTRE'))
      .reduce((somme, r) => somme + (num(r.credits) ?? 0), 0);
    const bilanAnnee = annee
      ? `<section class="bilan-annee">${bi('editions.documents.releve.creditsAnnee')} : <span class="lib">${echapper(
          `${formatNombre(num(annee.creditsAcquis) ?? 0, langue)}/${formatNombre(creditsAnnee, langue)}`,
        )}</span></section>`
      : '';
    const signataire = this.signataires(c.etablissement, 'RELEVE_NOTES')[0]!;
    const lieu = `${echapper(t('editions.documents.ville'))}, ${echapper(t('editions.documents.le'))} <span class="trad">/ ${echapper(traduire('editions.documents.le', l2))}</span> ......................`;

    return (
      tete +
      identite +
      corps.join('') +
      bilanAnnee +
      `<p class="legende-releve">${echapper(t('editions.documents.releve.legende'))}</p>` +
      this.grille(jeu, langue) +
      this.signature(signataire, langue, lieu, true)
    );
  }

  private semestreVide(semestre: 1 | 2, langue: Langue): string {
    return (
      `<section class="semestre">${this.bandeau(semestre, langue)}` +
      `<p class="sans-resultat">${echapper(traduire('editions.documents.releve.sansResultat', langue))}</p></section>`
    );
  }

  private bandeau(semestre: 1 | 2, langue: Langue): string {
    const cle = `editions.documents.releve.semestres.${semestre}`;
    return `<div class="bandeau">${echapper(traduire(cle, langue))} <span class="trad">/ ${echapper(traduire(cle, autre(langue)))}</span></div>`;
  }

  // Tableau d'un semestre (maquette) : une ligne par matière, regroupées par UE (code et intitulé fusionnés), ligne
  // de moyenne de l'UE, puis bilan du semestre ; valeurs du moteur seulement.
  private async tableSemestre(s: SemestreReleve, langue: Langue): Promise<string> {
    const l2 = autre(langue);
    const t = (cle: string, params?: Record<string, unknown>) => traduire(cle, langue, params);
    const th = (cle: string, classe: string, largeur?: string) =>
      `<th scope="col" class="${classe}"${largeur ? ` style="width:${largeur}"` : ''}>${echapper(t(`editions.documents.releve.colonnes.${cle}`))}` +
      (cle === 'codeUe'
        ? ''
        : `<span class="trad">/ ${echapper(traduire(`editions.documents.releve.colonnes.${cle}`, l2))}</span>`) +
      `</th>`;
    const matieres = s.resultats.filter((r) => r.niveau === 'MATIERE');
    const ues = s.resultats.filter((r) => r.niveau === 'UE');
    const ueIds = [...new Set([...matieres.map((m) => m.ueId!).filter(Boolean), ...ues.map((u) => u.referenceId)])];
    const [infosUe, infosMatiere] = await Promise.all([
      this.prisma.client.ue.findMany({ where: { id: { in: ueIds } } }),
      this.prisma.client.matiere.findMany({ where: { id: { in: matieres.map((m) => m.referenceId) } } }),
    ]);
    const ueParId = new Map(infosUe.map((u) => [u.id, u]));
    const matiereParId = new Map(infosMatiere.map((m) => [m.id, m]));
    const date = new Intl.DateTimeFormat('fr-FR', { timeZone: FUSEAU, month: '2-digit', year: 'numeric' }).format(
      s.execution.creeLe,
    );
    const note = (v: Prisma.Decimal | null) => (v === null ? '—' : formatNote(num(v)!, langue));
    const credits = (v: Prisma.Decimal | null) => (v === null ? '—' : formatNombre(num(v)!, langue));

    const lignes: string[] = [];
    const ordreUe = [...ueIds].sort((a, b) => (ueParId.get(a)?.code ?? '').localeCompare(ueParId.get(b)?.code ?? ''));
    for (const ueId of ordreUe) {
      const ue = ueParId.get(ueId);
      const ms = matieres
        .filter((m) => m.ueId === ueId)
        .sort((a, b) =>
          (matiereParId.get(a.referenceId)?.code ?? '').localeCompare(matiereParId.get(b.referenceId)?.code ?? ''),
        );
      const tetesUe = (n: number) =>
        `<td rowspan="${n}" class="ue code-ue">${echapper(ue?.code ?? '')}</td>` +
        `<td rowspan="${n}" class="ue">${echapper(ue ? intituleM(ue, langue) : '')}</td>`;
      ms.forEach((m, k) => {
        const mat = matiereParId.get(m.referenceId);
        const session = s.session.type === 'RATTRAPAGE' && m.mentionRattrapage ? 'RATTRAPAGE' : 'NORMALE';
        lignes.push(
          `<tr>${k === 0 ? tetesUe(ms.length) : ''}` +
            `<td>${echapper(mat ? `${mat.code} ${intituleM(mat, langue)}` : '')}</td>` +
            `<td class="d">${credits(m.credits)}</td>` +
            `<td class="d">${note(m.noteDeliberee ?? m.noteCalculee)}</td>` +
            `<td class="c session">${echapper(t(`editions.documents.releve.sessions.${session}`))}</td>` +
            `<td class="c">${date}</td>` +
            `<td>${echapper(this.resultatMatiere(m, langue))}</td>` +
            `<td class="d">${credits(m.creditsAcquis)}</td></tr>`,
        );
      });
      const u = ues.find((x) => x.referenceId === ueId);
      if (u) {
        if (!ms.length) lignes.push(`<tr>${tetesUe(1)}<td colspan="7"></td></tr>`);
        const statut = u.statut === 'VALIDE' ? 'ueValidee' : u.statut === 'INCOMPLET' ? 'ueIncomplete' : 'ueNonValidee';
        const parties = [
          t('editions.documents.releve.moyenneUe', { moyenne: note(u.noteDeliberee ?? u.noteCalculee) }),
          ...(u.lettre
            ? [
                t('editions.documents.releve.cote', {
                  cote: u.lettre,
                  points: u.points === null ? '—' : formatNote(num(u.points)!, langue),
                }),
              ]
            : []),
          t(`editions.documents.releve.${statut}`),
          `${credits(u.creditsAcquis)}/${credits(u.credits)}`,
        ];
        lignes.push(`<tr class="moyenne-ue"><td colspan="9">${echapper(parties.join(' — '))}</td></tr>`);
      }
    }

    const sem = s.resultats.find((r) => r.niveau === 'SEMESTRE');
    const bilan = sem
      ? `<p class="bilan-semestre">` +
        [
          `${this.bi('editions.documents.releve.moyenneSemestre', langue)} : ${note(sem.noteDeliberee ?? sem.noteCalculee)}`,
          `${this.bi('editions.documents.releve.creditsAcquis', langue)} : ${credits(sem.creditsAcquis)}/${credits(sem.credits)}`,
          ...(sem.mgp === null
            ? []
            : [`${this.bi('editions.documents.releve.mgp', langue)} : ${formatNote(num(sem.mgp)!, langue)}/4`]),
        ].join(' &nbsp;·&nbsp; ') +
        `</p>`
      : '';
    return (
      `<section class="semestre">${this.bandeau(s.semestre, langue)}` +
      `<table class="releve"><thead><tr>` +
      th('codeUe', '', '64px') +
      th('ue', '', '144px') +
      th('matiere', '') +
      th('credits', 'd', '48px') +
      th('note', 'd', '64px') +
      th('session', 'c', '44px') +
      th('date', 'c', '56px') +
      th('resultat', '', '96px') +
      th('creditsAcquis', 'd', '64px') +
      `</tr></thead><tbody>${lignes.join('')}</tbody></table>${bilan}</section>`
    );
  }

  private bi(cle: string, langue: Langue): string {
    return `${echapper(traduire(cle, langue))} <span class="trad">/ ${echapper(traduire(cle, autre(langue)))}</span>`;
  }

  // Résultat d'une matière (légende de la maquette) : V, C (compensée dans une UE validée), NV, AB, dispensée.
  private resultatMatiere(m: Resultat, langue: Langue): string {
    const cle = m.dispensee
      ? 'DISPENSEE'
      : m.statut === 'VALIDE' && m.acquisition === 'COMPENSATION'
        ? 'COMPENSEE'
        : (m.statut ?? null);
    return cle ? traduire(`editions.documents.releve.resultats.${cle}`, langue) : '—';
  }

  // Grille de notation du jeu de règles (RG-27), de la cote la plus haute à la plus basse, et ses mentions.
  private grille(jeu: JeuRegles, langue: Langue): string {
    const l2 = autre(langue);
    const tranches = [...jeu.grilleNotation].reverse(); // plus haute d'abord
    const f = (n: number) => (Number.isInteger(n) ? String(n) : formatNote(n, langue));
    const borne = (min: string, suivant: string | undefined) =>
      `${f(Number(min))} – ${f(suivant === undefined ? 20 : Number(suivant) - 0.01)}`;
    const croissant = jeu.grilleNotation;
    const intervalle = (k: number) => borne(croissant[k]!.min, croissant[k + 1]?.min);
    const cellules = (valeurs: string[]) => valeurs.map((v) => `<td>${echapper(v)}</td>`).join('');
    const tete = (cle: string) =>
      `<th>${echapper(traduire(cle, langue))} <span class="trad">/ ${echapper(traduire(cle, l2))}</span></th>`;
    const indices = croissant.map((_, k) => k).reverse();
    const table =
      `<table class="grille">` +
      `<tr>${tete('editions.documents.releve.grille.note')}${cellules(indices.map(intervalle))}</tr>` +
      `<tr class="cotes">${tete('editions.documents.releve.grille.cote')}${cellules(tranches.map((x) => x.cote))}</tr>` +
      `<tr>${tete('editions.documents.releve.grille.points')}${cellules(tranches.map((x) => formatNote(Number(x.points), langue)))}</tr>` +
      `</table>`;
    // Mentions : tranches consécutives de même mention réunies (« Bien 14 – 15,99 »).
    const groupes: { mention: string; de: number; a: number }[] = [];
    croissant.forEach((x, k) => {
      const mention = langue === 'EN' ? x.mentionEn : x.mentionFr;
      const dernier = groupes[groupes.length - 1];
      if (dernier && dernier.mention === mention) dernier.a = k;
      else groupes.push({ mention, de: k, a: k });
    });
    const mentions = [...groupes]
      .reverse()
      .map((g, k, tous) => {
        const bas = Number(croissant[g.de]!.min);
        const suivant = croissant[g.a + 1]?.min;
        if (k === 0) return `${g.mention} ≥ ${f(bas)}`;
        if (k === tous.length - 1 && suivant !== undefined) return `${g.mention} < ${f(Number(suivant))}`;
        return `${g.mention} ${f(bas)} – ${f(suivant === undefined ? 20 : Number(suivant) - 0.01)}`;
      })
      .join(' · ');
    return (
      table +
      `<p class="mentions-grille">${echapper(traduire('editions.documents.releve.mentionsGrille', langue, { mentions }))}</p>`
    );
  }

  // Bloc de signature (maquette) : lieu et date, qualité (et sa traduction sur le relevé), nom, place du cachet.
  private signature(
    s: { qualite: string; qualiteEn: string; nom: string | null },
    langue: Langue,
    lieuHtml: string,
    bilingue: boolean,
  ): string {
    const qualite = langue === 'EN' ? s.qualiteEn : s.qualite;
    const traduction = langue === 'EN' ? s.qualite : s.qualiteEn;
    return (
      `<section class="signature-document"><div class="bloc"><div>` +
      `<p class="lieu">${lieuHtml}</p>` +
      `<p class="qualite">${echapper(qualite)}</p>` +
      (bilingue && traduction !== qualite ? `<p class="trad">${echapper(traduction)}</p>` : '') +
      (s.nom ? `<p class="nom">${echapper(s.nom)}</p>` : '') +
      `<div class="espace"></div></div>` +
      `<div class="cachet">${echapper(traduire('editions.documents.cachet', langue))}</div>` +
      `</div></section>`
    );
  }

  // Signataires du type (É-21) en français et en anglais ; à défaut, le Doyen (catalogue).
  private signataires(e: Etablissement, type: string): { qualite: string; qualiteEn: string; nom: string | null }[] {
    const tous = (e.signataires ?? {}) as Record<string, unknown>;
    const liste = Array.isArray(tous[type])
      ? (tous[type] as { qualite?: unknown; qualiteEn?: unknown; nom?: unknown }[])
      : [];
    const lus = liste
      .filter((s) => typeof s?.qualite === 'string' && s.qualite)
      .map((s) => ({
        qualite: String(s.qualite),
        qualiteEn: typeof s.qualiteEn === 'string' && s.qualiteEn ? s.qualiteEn : String(s.qualite),
        nom: typeof s.nom === 'string' && s.nom ? s.nom : null,
      }));
    return lus.length
      ? lus
      : [
          {
            qualite: traduire('editions.documents.signataire', 'FR'),
            qualiteEn: traduire('editions.documents.signataire', 'EN'),
            nom: null,
          },
        ];
  }

  private numero(reference: string | null, langue: Langue): string | null {
    return reference ? traduire('editions.documents.numero', langue, { reference }) : null;
  }

  // ─── lectures ───

  private async inscription(id: string): Promise<InscriptionLue> {
    const i = await this.prisma.client.inscription.findUnique({ where: { id }, include: INSCRIPTION });
    if (!i) throw erreurs.introuvable({ objet: 'Inscription' });
    return i;
  }

  // Inscriptions du relevé : celle demandée, ou toutes celles du niveau (et de la spécialité) de l'année, dans l'ordre
  // alphabétique.
  private async inscriptionsReleve(p: ParametresReleve): Promise<InscriptionLue[]> {
    if (p.inscription) return [await this.inscription(p.inscription)];
    const annee: AnneeAcademique = await this.annees.anneeOuOuverte(p.annee);
    const niveau = await this.prisma.client.niveau.findUnique({ where: { code: p.niveau! } });
    if (!niveau) throw erreurs.introuvable({ objet: 'Niveau' });
    return this.prisma.client.inscription.findMany({
      where: {
        anneeLibelle: annee.libelle,
        formation: {
          anneeId: annee.id,
          niveauId: niveau.id,
          ...(p.specialite
            ? p.specialite === '-'
              ? { specialiteId: null }
              : { specialite: { code: p.specialite } }
            : {}),
        },
      },
      include: INSCRIPTION,
      orderBy: [{ etudiant: { noms: 'asc' } }, { etudiant: { prenoms: 'asc' } }, { etudiant: { matricule: 'asc' } }],
    });
  }

  // Semestres calculés de l'année de l'inscription : pour chacun, la dernière exécution du rattrapage si
  // l'inscription y figure, sinon celle de la session normale (mêmes règles que le passage au semestre suivant).
  private async semestres(i: InscriptionLue): Promise<SemestreReleve[]> {
    const sessions = await this.prisma.client.session.findMany({
      where: { anneeId: i.formation.anneeId },
      include: { executions: { orderBy: { numero: 'desc' }, take: 1 } },
    });
    const semestres: SemestreReleve[] = [];
    for (const semestre of [1, 2] as const) {
      for (const type of ['RATTRAPAGE', 'NORMALE'] as const) {
        const s = sessions.find((x) => x.semestre === semestre && x.type === type);
        const execution = s?.executions[0];
        if (!s || !execution) continue;
        const resultats = await this.prisma.client.resultat.findMany({
          where: { executionId: execution.id, inscriptionId: i.id },
        });
        if (!resultats.length) continue;
        semestres.push({ semestre, session: s, execution, resultats });
        break;
      }
    }
    return semestres;
  }

  private async regles(i: InscriptionLue): Promise<JeuRegles> {
    return this.inscriptions.regles(i.formation.anneeId);
  }

  private async jeuDe(e: ExecutionCalcul): Promise<JeuRegles> {
    const jeu = await this.prisma.client.jeuRegles.findUniqueOrThrow({ where: { id: e.jeuReglesId } });
    return JeuReglesSchema.parse(jeu.parametres);
  }
}

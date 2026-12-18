// Listes de contrôle de la session (I2-09 ; RG-31, RG-53 ; E-04, E-05, E-06 du cahier d'analyse) : notes de TD
// d'une matière, liste anonymats – matricules – noms d'une épreuve (confidentielle), liste anonymats – notes.
// Chaque liste porte un cartouche complet (année, semestre, session, cycle, niveau, spécialité, UE, matière,
// enseignants, date de l'épreuve, saisi par, contrôlé par, fin de saisie), le nombre de lignes, la référence du
// document (toujours définitif) et, à partir de la deuxième édition, « Réimpression n° k » (journalisée).
// Anonymat (DA-42, invariant 3) : la liste des notes par anonymat ne porte aucune identité ; la liste des anonymats
// n'est éditée et téléchargée qu'au droit F-20 V ; la séparation épreuve par épreuve (RG-39, RG-50) s'applique à
// l'édition comme au téléchargement, et le téléchargement de la correspondance avant la levée est journalisé
// (CORRESPONDANCE_CONSULTEE) comme sa consultation à l'écran. Lecture seule, hormis le journal.
import { Injectable } from '@nestjs/common';
import type { TypeEditionDisponible } from '@fseg/contrats';
import { Prisma, type Epreuve } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { ErreurApi, erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { affectationEnCours } from '../enseignants/perimetre.js';
import {
  aSaisiDesNotes,
  aVuLaCorrespondance,
  CORRESPONDANCE_CONSULTEE,
  ecartPresents,
  NOTE_COURANTE,
} from '../evaluations/copies.regles.js';
import { libelleFormation } from '../parcours/programme.regles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { formatDate, formatHeure, formatNombre, type Cellule, type Colonne, type DocumentListe } from './gabarits.js';

type Tx = Prisma.TransactionClient;
type TypeControle = Extract<TypeEditionDisponible, 'NOTES_TD' | 'LISTE_ANONYMATS' | 'LISTE_NOTES_ANONYMAT'>;
type Libelle = { libelle: string; libelleEn: string | null };
type Intitule = { code: string; intitule: string; intituleEn: string | null; credits: Prisma.Decimal };

export const TYPES_CONTROLE: readonly TypeControle[] = ['NOTES_TD', 'LISTE_ANONYMATS', 'LISTE_NOTES_ANONYMAT'];
export const estTypeControle = (t: string): t is TypeControle => (TYPES_CONTROLE as readonly string[]).includes(t);

const separation = () => new ErreurApi(403, 'SEPARATION_ANONYMAT');
const FORMATION = { include: { niveau: { include: { cycle: true } }, filiere: true, specialite: true } } as const;
type FormationLue = Prisma.FormationGetPayload<typeof FORMATION>;

const libelle = (x: Libelle, langue: Langue) => (langue === 'EN' && x.libelleEn ? x.libelleEn : x.libelle);
const uniques = (valeurs: string[]) => [...new Set(valeurs.filter(Boolean))];
// Notes à deux décimales, virgule décimale en français (partie 50, « Règles de mise en page »).
const note = (n: Prisma.Decimal | null, langue: Langue) =>
  n === null
    ? null
    : new Intl.NumberFormat(langue === 'EN' ? 'en-GB' : 'fr-FR', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }).format(Number(n));

// Clé de la liste dans ses paramètres : l'épreuve, ou la matière pour les notes de TD.
export const cleControle = (type: TypeControle): 'epreuve' | 'matiere' => (type === 'NOTES_TD' ? 'matiere' : 'epreuve');

@Injectable()
export class ListesControleService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly habilitations: HabilitationsService,
  ) {}

  private utilisateur(): string {
    return contexteCourant()!.utilisateurId!;
  }

  // ─── demande (dans la transaction qui crée le document) ───

  // Contrôle l'objet de la liste, la séparation (demande d'un utilisateur seulement : une liste commandée par
  // « Terminer la saisie » est produite pour le responsable des examens), compte les éditions précédentes depuis la
  // dernière fin de saisie (réimpression n° k, RG-53, journalisée) et renvoie les paramètres enregistrés.
  async preparer(
    tx: Tx,
    type: TypeControle,
    parametres: Record<string, unknown>,
    o: { automatique: boolean; depuis?: Date },
  ): Promise<Record<string, unknown>> {
    const cle = cleControle(type);
    const id = String(parametres[cle]);
    let depuis = o.depuis ?? new Date(0);
    if (type === 'NOTES_TD') {
      if (!(await tx.matiere.findUnique({ where: { id }, select: { id: true } })))
        throw erreurs.introuvable({ objet: 'Matiere' });
    } else {
      const e = await tx.epreuve.findUnique({ where: { id } });
      if (!e) throw erreurs.introuvable({ objet: 'Epreuve' });
      if (!o.automatique) await this.separer(tx, type, e);
      depuis = o.depuis ?? (type === 'LISTE_ANONYMATS' ? e.enTetesTerminesLe : e.notesTermineesLe) ?? new Date(0);
    }
    const reimpression = await tx.documentEdite.count({
      where: { type, parametres: { path: [cle], equals: id }, editeLe: { gte: depuis } },
    });
    if (reimpression > 0)
      await this.audit.ecrire(tx, {
        action: 'EDITION_REIMPRESSION',
        objet: cle === 'matiere' ? 'Matiere' : 'Epreuve',
        objetId: id,
        nouvelleValeur: { type, reimpression },
      });
    return { [cle]: id, ...(reimpression > 0 ? { reimpression } : {}) };
  }

  // ─── téléchargement ───

  // Contrôles propres au fichier d'une liste de contrôle, en plus du droit de lecture du type (service des
  // éditions) : correspondance au seul droit F-20 V, séparation, journal de la consultation avant la levée ;
  // notes de TD : périmètre des matières de l'enseignant (F-19 L, profil ENS).
  async verifierTelechargement(type: TypeControle, parametres: Record<string, unknown>): Promise<void> {
    const db = this.prisma.client;
    const profils = contexteCourant()?.profils ?? [];
    if (type === 'NOTES_TD') {
      const perimetres = this.habilitations.perimetres(profils, 'F-19', 'L');
      if (perimetres?.has('matieres')) {
        const affecte = await db.affectationEnseignement.findFirst({
          where: { matiereId: String(parametres.matiere), ...affectationEnCours(this.utilisateur()) },
          select: { id: true },
        });
        if (!affecte) throw erreurs.droitInsuffisant({ fonction: 'F-19', niveau: 'L', perimetre: 'matieres' });
      }
      return;
    }
    const e = await db.epreuve.findUnique({ where: { id: String(parametres.epreuve) } });
    if (!e) throw erreurs.introuvable({ objet: 'Epreuve' });
    if (type === 'LISTE_ANONYMATS' && !this.habilitations.autorise(profils, 'F-20', 'V'))
      throw erreurs.droitInsuffisant({ fonction: 'F-20', niveau: 'V' });
    await this.separer(db, type, e);
    if (type === 'LISTE_ANONYMATS' && !e.anonymatLeve)
      await this.audit.ecrireSeul({ action: CORRESPONDANCE_CONSULTEE, objet: 'Epreuve', objetId: e.id });
  }

  // Séparation épreuve par épreuve, avant la levée : qui a saisi des notes ne voit pas la correspondance ; qui a vu
  // la correspondance ne lit pas les notes (RG-39, RG-50, DA-42).
  private async separer(tx: Tx, type: TypeControle, e: Epreuve): Promise<void> {
    if (e.anonymatLeve) return;
    const moi = this.utilisateur();
    if (type === 'LISTE_ANONYMATS' && (await aSaisiDesNotes(tx, e.id, moi))) throw separation();
    if (type === 'LISTE_NOTES_ANONYMAT' && (await aVuLaCorrespondance(tx, e.id, moi))) throw separation();
  }

  // ─── construction (tâche différée) ───

  async construire(
    type: TypeControle,
    parametres: Record<string, unknown>,
    langue: Langue,
    maintenant: Date,
  ): Promise<DocumentListe> {
    const reimpression = Number(parametres.reimpression ?? 0);
    const doc =
      type === 'NOTES_TD'
        ? await this.notesTd(String(parametres.matiere), langue)
        : type === 'LISTE_ANONYMATS'
          ? await this.anonymats(String(parametres.epreuve), langue)
          : await this.notesAnonymat(String(parametres.epreuve), langue);
    if (reimpression > 0)
      doc.mentions = [...(doc.mentions ?? []), traduire('editions.mentions.reimpression', langue, { n: reimpression })];
    // RG-53 : date et heure d'édition.
    doc.dateEdition = traduire('editions.editionDuHeure', langue, {
      date: formatDate(maintenant),
      heure: formatHeure(maintenant),
    });
    return doc;
  }

  // E-05 : anonymat, matricule, noms et prénoms, formation, observation ; « CONFIDENTIEL » (É-10 critère 4).
  private async anonymats(epreuveId: string, langue: Langue): Promise<DocumentListe> {
    const t = (cle: string, p?: Record<string, unknown>) => traduire(cle, langue, p);
    const e = await this.epreuve(epreuveId);
    const copies = await this.prisma.client.copie.findMany({
      where: { epreuveId, annulee: false },
      include: { inscription: { include: { etudiant: true, formation: FORMATION } } },
      orderBy: { numeroAnonymat: 'asc' },
    });
    const lignes: Cellule[][] = copies.map((c, n) => [
      n + 1,
      c.numeroAnonymat,
      c.inscription?.etudiant.matricule ?? c.matriculeSaisi,
      c.inscription ? `${c.inscription.etudiant.noms} ${c.inscription.etudiant.prenoms}`.trim() : null,
      c.inscription ? libelleFormation(c.inscription.formation) : null,
      [
        c.rattachement === 'MATRICULE_INCONNU' ? t('editions.observations.matriculeInconnu') : '',
        c.composeSansAutorisation ? t('editions.observations.sansAutorisation') : '',
      ]
        .filter(Boolean)
        .join(' ; ') || null,
    ]);
    const saisiPar = await this.noms(copies.map((c) => c.creeParId));
    return {
      titre: t('editions.titres.LISTE_ANONYMATS'),
      libelleType: t('editions.libelles.LISTE_ANONYMATS'),
      mentions: [t('editions.mentions.confidentiel')],
      cartouche: [
        ...(await this.cartoucheEpreuve(e, langue)),
        ...this.trace(langue, saisiPar, e.enTetesTerminesLe, await this.nom(e.associationsPointeesParId)),
      ],
      dateEdition: '',
      sections: [
        {
          feuille: t('editions.feuilles.liste'),
          nouvellePage: false,
          colonnes: [
            this.col('numero', langue, 'nombre', '10mm'),
            this.col('numeroAnonymat', langue, 'texte', '22mm'),
            this.col('matricule', langue, 'texte', '24mm'),
            this.col('nomsPrenoms', langue),
            this.col('formation', langue, 'texte', '18mm'),
            this.col('observation', langue, 'texte', '38mm'),
          ],
          lignes,
          // RG-56 : présents relevés sur la feuille d'émargement, copies non annulées et écart.
          resume: [
            t('editions.resume.lignes', { n: lignes.length }),
            e.nombrePresents === null
              ? t('editions.resume.presentsNonSaisis', { copies: lignes.length })
              : t('editions.resume.presents', {
                  presents: e.nombrePresents,
                  copies: lignes.length,
                  ecart: ecartPresents(e.nombrePresents, lignes.length),
                }),
          ],
        },
      ],
    };
  }

  // E-06 : anonymat et note, sans aucune identité (DA-42) ; pointée contre la fiche de report (RG-31).
  private async notesAnonymat(epreuveId: string, langue: Langue): Promise<DocumentListe> {
    const t = (cle: string, p?: Record<string, unknown>) => traduire(cle, langue, p);
    const e = await this.epreuve(epreuveId);
    const copies = await this.prisma.client.copie.findMany({
      where: { epreuveId, annulee: false },
      include: NOTE_COURANTE,
      orderBy: { numeroAnonymat: 'asc' },
    });
    const courantes = copies.map((c) => ({ numero: c.numeroAnonymat, n: c.notes[0] }));
    const lignes: Cellule[][] = courantes.map(({ numero, n }, i) => [
      i + 1,
      numero,
      n ? note(n.note, langue) : null,
      !n
        ? t('editions.observations.sansNote')
        : [
            n.presence === 'ABSENT' ? t('editions.observations.absent') : '',
            n.version > 1 ? t('editions.observations.corrigee', { version: n.version }) : '',
          ]
            .filter(Boolean)
            .join(' ; ') || null,
    ]);
    const saisiPar = await this.noms(courantes.map((c) => c.n?.auteurId ?? ''));
    const absents = courantes.filter((c) => c.n?.presence === 'ABSENT').length;
    const sansNote = courantes.filter((c) => !c.n).length;
    return {
      titre: t('editions.titres.LISTE_NOTES_ANONYMAT'),
      libelleType: t('editions.libelles.LISTE_NOTES_ANONYMAT'),
      cartouche: [
        ...(await this.cartoucheEpreuve(e, langue)),
        ...this.trace(langue, saisiPar, e.notesTermineesLe, await this.nom(e.notesPointeesParId)),
      ],
      dateEdition: '',
      sections: [
        {
          feuille: t('editions.feuilles.liste'),
          nouvellePage: false,
          colonnes: [
            this.col('numero', langue, 'nombre', '12mm'),
            this.col('numeroAnonymat', langue, 'texte', '30mm'),
            this.col('note', langue, 'nombre', '24mm'),
            this.col('observation', langue),
          ],
          lignes,
          resume: [
            t('editions.resume.lignes', { n: lignes.length }),
            t('editions.resume.notees', { n: courantes.length - absents - sansNote }),
            t('editions.resume.absents', { n: absents }),
            t('editions.resume.sansNote', { n: sansNote }),
          ],
        },
      ],
    };
  }

  // E-04 : notes de TD d'une matière (dernière version), à faire signer par l'enseignant responsable.
  private async notesTd(matiereId: string, langue: Langue): Promise<DocumentListe> {
    const t = (cle: string, p?: Record<string, unknown>) => traduire(cle, langue, p);
    const m = await this.prisma.client.matiere.findUnique({
      where: { id: matiereId },
      include: { ue: { include: { formation: { include: { annee: true, ...FORMATION.include } } } } },
    });
    if (!m) throw erreurs.introuvable({ objet: 'Matiere' });
    const f = m.ue.formation;
    // Inscrits qui suivent la matière (programme, non dispensée) ou qui ont déjà une note de TD.
    const inscriptions = await this.prisma.client.inscription.findMany({
      where: {
        OR: [
          { programme: { some: { matiereId, annulee: false, dispensee: false } } },
          { notesTd: { some: { matiereId } } },
        ],
      },
      include: { etudiant: true, notesTd: { where: { matiereId }, orderBy: { version: 'desc' }, take: 1 } },
      orderBy: [{ etudiant: { noms: 'asc' } }, { etudiant: { prenoms: 'asc' } }, { etudiant: { matricule: 'asc' } }],
    });
    const lignes: Cellule[][] = inscriptions.map((i, n) => {
      const td = i.notesTd[0];
      return [
        n + 1,
        i.etudiant.matricule,
        `${i.etudiant.noms} ${i.etudiant.prenoms}`.trim(),
        td ? note(td.presenceParticipation, langue) : null,
        td ? note(td.controleContinu, langue) : null,
        td ? note(td.total, langue) : null,
      ];
    });
    const courantes = inscriptions.flatMap((i) => i.notesTd);
    const enseignants = await this.enseignants(matiereId);
    const saisiPar = await this.noms(courantes.map((n) => n.auteurId));
    const validePar = await this.noms(courantes.map((n) => n.valideeParId ?? ''));
    return {
      titre: t('editions.titres.NOTES_TD'),
      libelleType: t('editions.libelles.NOTES_TD'),
      cartouche: [
        this.ligne('anneeAcademique', langue, f.annee.libelle),
        this.ligne('semestre', langue, String(m.ue.semestre)),
        ...this.formation([f], langue),
        this.ligne('ue', langue, this.intitule(m.ue, langue)),
        this.ligne('matiere', langue, this.intitule(m, langue)),
        this.ligne('enseignantResponsable', langue, enseignants.responsable ?? this.vide(langue)),
        this.ligne('chargesTd', langue, enseignants.chargesTd.join(', ') || this.vide(langue)),
        this.ligne('saisiPar', langue, saisiPar.join(', ') || this.vide(langue)),
        this.ligne('controlePar', langue, validePar.join(', ') || this.vide(langue)),
      ],
      dateEdition: '',
      sections: [
        {
          feuille: t('editions.feuilles.liste'),
          nouvellePage: false,
          colonnes: [
            this.col('numero', langue, 'nombre', '10mm'),
            this.col('matricule', langue, 'texte', '24mm'),
            this.col('nomsPrenoms', langue),
            this.col('presenceParticipation', langue, 'nombre', '28mm'),
            this.col('controleContinu', langue, 'nombre', '24mm'),
            this.col('totalTd', langue, 'nombre', '22mm'),
          ],
          lignes,
          resume: [
            traduire('editions.effectif', langue, { n: lignes.length }),
            t('editions.resume.notees', { n: courantes.length }),
          ],
        },
      ],
      // Signature de l'enseignant (E-04) quand l'établissement n'a pas paramétré de signataires pour ce type.
      signatures: [{ qualite: t('editions.signatures.enseignant'), nom: enseignants.responsable }],
    };
  }

  // ─── cartouche ───

  private async epreuve(id: string) {
    const e = await this.prisma.client.epreuve.findUnique({
      where: { id },
      include: { session: { include: { annee: true } }, matiere: { include: { ue: true } } },
    });
    if (!e) throw erreurs.introuvable({ objet: 'Epreuve' });
    return e;
  }

  // Année, semestre, session, cycle, niveau, spécialité (formations qui composent ensemble), UE, matière,
  // enseignant responsable, date de l'épreuve (CdCF § 8, partie 50 « Cartouche »).
  private async cartoucheEpreuve(
    e: Awaited<ReturnType<ListesControleService['epreuve']>>,
    langue: Langue,
  ): Promise<DocumentListe['cartouche']> {
    const s = e.session;
    const formations = await this.prisma.client.formation.findMany({
      where: {
        anneeId: s.anneeId,
        ues: { some: { semestre: s.semestre, matieres: { some: { code: e.codeMatiere } } } },
      },
      ...FORMATION,
      orderBy: [{ niveau: { ordre: 'asc' } }, { id: 'asc' }],
    });
    const enseignants = await this.enseignants(e.matiereId);
    return [
      this.ligne('anneeAcademique', langue, s.annee.libelle),
      this.ligne('semestre', langue, String(s.semestre)),
      this.ligne('session', langue, traduire(`editions.cartouche.sessions.${s.type}`, langue)),
      ...this.formation(formations, langue),
      this.ligne('ue', langue, this.intitule(e.matiere.ue, langue)),
      this.ligne('matiere', langue, this.intitule(e.matiere, langue)),
      this.ligne('enseignantResponsable', langue, enseignants.responsable ?? this.vide(langue)),
      this.ligne('dateEpreuve', langue, e.date ? formatDate(e.date) : this.vide(langue)),
    ];
  }

  private formation(formations: FormationLue[], langue: Langue): DocumentListe['cartouche'] {
    const joindre = (v: string[]) => uniques(v).join(', ') || this.vide(langue);
    return [
      this.ligne('cycle', langue, joindre(formations.map((f) => libelle(f.niveau.cycle, langue)))),
      this.ligne('niveau', langue, joindre(formations.map((f) => libelle(f.niveau, langue)))),
      this.ligne('specialite', langue, joindre(formations.map((f) => libelle(f.specialite ?? f.filiere, langue)))),
    ];
  }

  // Saisi par, fin de saisie et contrôlé par (RG-50 (5), RG-53).
  private trace(langue: Langue, saisiPar: string[], fin: Date | null, controlePar: string | null) {
    return [
      this.ligne('saisiPar', langue, saisiPar.join(', ') || this.vide(langue)),
      this.ligne(
        'finSaisie',
        langue,
        fin
          ? traduire('editions.cartouche.dateHeure', langue, { date: formatDate(fin), heure: formatHeure(fin) })
          : traduire('editions.cartouche.enCours', langue),
      ),
      this.ligne('controlePar', langue, controlePar ?? this.vide(langue)),
    ];
  }

  // Enseignants affectés (RG-40) : responsable et chargés de TD, affectations validées en cours.
  private async enseignants(matiereId: string): Promise<{ responsable: string | null; chargesTd: string[] }> {
    const affectations = await this.prisma.client.affectationEnseignement.findMany({
      where: { matiereId, statut: 'VALIDEE', OR: [{ dateFin: null }, { dateFin: { gte: new Date() } }] },
      include: { enseignant: true },
      orderBy: { dateDebut: 'asc' },
    });
    const nom = (a: (typeof affectations)[number]) => `${a.enseignant.nom} ${a.enseignant.prenoms}`.trim();
    const responsable = affectations.find((a) => a.role === 'RESPONSABLE');
    return {
      responsable: responsable ? nom(responsable) : null,
      chargesTd: uniques(affectations.filter((a) => a.role === 'CHARGE_TD').map(nom)),
    };
  }

  private intitule(x: Intitule, langue: Langue): string {
    return traduire('editions.cartouche.intitule', langue, {
      code: x.code,
      intitule: langue === 'EN' && x.intituleEn ? x.intituleEn : x.intitule,
      credits: formatNombre(Number(x.credits), langue),
    });
  }

  private ligne(cle: string, langue: Langue, valeur: string) {
    return {
      libelle: traduire('editions.cartouche.etiquette', langue, {
        libelle: traduire(`editions.cartouche.${cle}`, langue),
      }),
      valeur,
    };
  }

  private vide(langue: Langue): string {
    return traduire('editions.cartouche.nonRenseigne', langue);
  }

  private col(cle: string, langue: Langue, type: Colonne['type'] = 'texte', largeur?: string): Colonne {
    return { libelle: traduire(`editions.colonnes.${cle}`, langue), type, ...(largeur ? { largeur } : {}) };
  }

  private async nom(id: string | null): Promise<string | null> {
    return id ? ((await this.noms([id]))[0] ?? null) : null;
  }

  // Noms des agents (jamais des étudiants), dans l'ordre de première apparition.
  private async noms(ids: string[]): Promise<string[]> {
    const liste = uniques(ids);
    if (!liste.length) return [];
    const u = await this.prisma.client.utilisateur.findMany({ where: { id: { in: liste } } });
    const parId = new Map(u.map((x) => [x.id, `${x.prenoms} ${x.nom}`.trim()]));
    return liste.map((id) => parId.get(id) ?? id);
  }
}

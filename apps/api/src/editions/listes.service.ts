// Données des listes de l'incrément 1 (É-17, fiche des listes de l'interface § 3) : chaque liste est résolue dans la
// langue du document (titres, colonnes, cartouche tirés des catalogues ; intitulés du référentiel dans la langue,
// à défaut en français, Q60 ; noms jamais traduits). Le service des éditions en fait un PDF ou un classeur.
// Lecture seule : les autorisations viennent du service des inscriptions (RG-08, RG-09, RG-29), le reste de lectures
// directes, sans aucune écriture.
import { Injectable } from '@nestjs/common';
import type { TypeEditionDisponible } from '@fseg/contrats';
import type { AnneeAcademique, Prisma } from '../generated/prisma/client.js';
import { erreurs } from '../commun/erreurs.js';
import { traduire, type Langue } from '../commun/i18n.js';
import { AutorisationsService } from '../inscriptions/autorisations.service.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { libelleFormation, lignesComposant } from '../parcours/programme.regles.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { formatDate, formatHeure, formatNombre, type Cellule, type Colonne, type DocumentListe } from './gabarits.js';

interface FiltresFormation {
  annee?: string;
  formation?: string;
  niveau?: string;
  specialite?: string;
}

type Libelle = { libelle: string; libelleEn: string | null };
type Intitule = { code: string; intitule: string; intituleEn: string | null; credits: Prisma.Decimal };

// Feuille de présence : l'épreuve de la session ; la salle imprimée (à défaut, celle de l'épreuve).
export interface ParametresPresence {
  session: string;
  epreuve: string;
  salle?: string;
}

interface Construction {
  langue: Langue;
  maintenant: Date;
  publie: boolean; // document publié : filtre des résultats retenus (invariant 14)
}

const intitule = (x: Libelle, langue: Langue) => (langue === 'EN' && x.libelleEn ? x.libelleEn : x.libelle);

@Injectable()
export class ListesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly annees: AnneesService,
    private readonly autorisations: AutorisationsService,
  ) {}

  async construire(
    type: Extract<
      TypeEditionDisponible,
      'LISTE_ETUDIANTS' | 'LISTE_PAIEMENTS' | 'LISTE_AUTORISES' | 'FEUILLE_PRESENCE'
    >,
    parametres: Record<string, unknown>,
    langue: Langue,
    o: { maintenant?: Date; publie?: boolean } = {},
  ): Promise<DocumentListe> {
    const c: Construction = { langue, maintenant: o.maintenant ?? new Date(), publie: o.publie ?? false };
    switch (type) {
      case 'LISTE_ETUDIANTS':
        return this.etudiants(parametres as FiltresFormation, c);
      case 'LISTE_PAIEMENTS':
        return this.paiements(parametres as FiltresFormation & { du?: string; au?: string; banque?: string }, c);
      case 'LISTE_AUTORISES':
        return this.autorises(parametres as unknown as FiltresFormation & { semestre: 1 | 2 }, c);
      case 'FEUILLE_PRESENCE':
        return this.presence(parametres as unknown as ParametresPresence, c);
    }
  }

  // Invariant 14 (RG-30) : un document publié n'affiche jamais une inscription dont les résultats sont retenus.
  // Renvoie les inscriptions à garder et le nombre d'exclues (« n résultats non publiés », É-17).
  async exclureRetenues(inscriptionIds: string[], publie: boolean): Promise<{ gardees: Set<string>; exclues: number }> {
    if (!publie) return { gardees: new Set(inscriptionIds), exclues: 0 };
    const retenues = await this.prisma.client.retenueResultats.findMany({
      where: { inscriptionId: { in: inscriptionIds }, leveeLe: null },
      select: { inscriptionId: true },
    });
    const exclues = new Set(retenues.map((r) => r.inscriptionId));
    return { gardees: new Set(inscriptionIds.filter((i) => !exclues.has(i))), exclues: exclues.size };
  }

  // ─── LISTE_ETUDIANTS (E-01) : N°, matricule, noms et prénoms, sexe, date de naissance, filière ───

  private async etudiants(p: FiltresFormation, { langue, maintenant, publie }: Construction): Promise<DocumentListe> {
    const annee = await this.annees.anneeOuOuverte(p.annee);
    const t = (cle: string) => traduire(cle, langue);
    const inscriptions = await this.prisma.client.inscription.findMany({
      where: { anneeLibelle: annee.libelle, formation: this.filtreFormation(annee, p) },
      include: { etudiant: true, formation: { include: { filiere: true, specialite: true } } },
      orderBy: [{ etudiant: { noms: 'asc' } }, { etudiant: { prenoms: 'asc' } }, { etudiant: { matricule: 'asc' } }],
    });
    const { gardees, exclues } = await this.exclureRetenues(
      inscriptions.map((i) => i.id),
      publie,
    );
    const lignes: Cellule[][] = inscriptions
      .filter((i) => gardees.has(i.id))
      .map((i, n) => [
        n + 1,
        i.etudiant.matricule,
        `${i.etudiant.noms} ${i.etudiant.prenoms}`.trim(),
        i.etudiant.sexe,
        i.etudiant.dateNaissance,
        intitule(i.formation.specialite ?? i.formation.filiere, langue),
      ]);
    return {
      titre: t('editions.titres.LISTE_ETUDIANTS'),
      libelleType: t('editions.libelles.LISTE_ETUDIANTS'),
      cartouche: await this.cartouche(annee, p, langue),
      dateEdition: traduire('editions.editionDu', langue, { date: formatDate(maintenant) }),
      sections: [
        {
          feuille: t('editions.feuilles.liste'),
          nouvellePage: false,
          colonnes: [
            this.col('numero', langue, 'nombre', '10mm'),
            this.col('matricule', langue, 'texte', '24mm'),
            this.col('nomsPrenoms', langue),
            this.col('sexe', langue, 'texte', '12mm'),
            this.col('dateNaissance', langue, 'date', '26mm'),
            this.col('filiere', langue),
          ],
          lignes,
          resume: this.resume([traduire('editions.effectif', langue, { n: lignes.length })], exclues, langue),
        },
      ],
    };
  }

  // ─── LISTE_PAIEMENTS (E-02) : reçus valides, par étudiant puis par date ───

  private async paiements(
    p: FiltresFormation & { du?: string; au?: string; banque?: string },
    { langue, maintenant, publie }: Construction,
  ): Promise<DocumentListe> {
    const annee = await this.annees.anneeOuOuverte(p.annee);
    const t = (cle: string) => traduire(cle, langue);
    const paiements = await this.prisma.client.paiement.findMany({
      where: {
        statut: 'VALIDE',
        inscription: { anneeLibelle: annee.libelle, formation: this.filtreFormation(annee, p) },
        ...(p.du || p.au
          ? {
              datePaiement: {
                ...(p.du ? { gte: new Date(`${p.du}T00:00:00.000Z`) } : {}),
                ...(p.au ? { lte: new Date(`${p.au}T23:59:59.999Z`) } : {}),
              },
            }
          : {}),
        ...(p.banque ? { banque: { equals: p.banque, mode: 'insensitive' } } : {}),
      },
      include: {
        inscription: {
          include: { etudiant: true, formation: { include: { niveau: true, filiere: true, specialite: true } } },
        },
      },
      orderBy: [
        { inscription: { etudiant: { noms: 'asc' } } },
        { inscription: { etudiant: { prenoms: 'asc' } } },
        { datePaiement: 'asc' },
      ],
    });
    const { gardees, exclues } = await this.exclureRetenues(
      [...new Set(paiements.map((x) => x.inscriptionId))],
      publie,
    );
    const retenus = paiements.filter((x) => gardees.has(x.inscriptionId));
    const lignes: Cellule[][] = retenus.map((x, n) => {
      const f = x.inscription.formation;
      return [
        n + 1,
        x.inscription.etudiant.matricule,
        `${x.inscription.etudiant.noms} ${x.inscription.etudiant.prenoms}`.trim(),
        `${f.niveau.code} ${f.specialite?.code ?? f.filiere.code}`,
        t(`editions.natures.${x.nature}`),
        x.tranche,
        x.banque,
        x.numeroRecu,
        x.datePaiement,
        x.montant,
      ];
    });
    const total = retenus.reduce((s, x) => s + x.montant, 0);
    const cartouche = await this.cartouche(annee, p, langue);
    if (p.du || p.au)
      cartouche.push({
        libelle: this.etiquette('periode', langue),
        valeur:
          p.du && p.au
            ? traduire('editions.cartouche.duAu', langue, { du: this.jour(p.du), au: this.jour(p.au) })
            : p.du
              ? traduire('editions.cartouche.du', langue, { date: this.jour(p.du) })
              : traduire('editions.cartouche.au', langue, { date: this.jour(p.au!) }),
      });
    if (p.banque) cartouche.push({ libelle: this.etiquette('banque', langue), valeur: p.banque });
    return {
      titre: t('editions.titres.LISTE_PAIEMENTS'),
      libelleType: t('editions.libelles.LISTE_PAIEMENTS'),
      cartouche,
      dateEdition: traduire('editions.editionDu', langue, { date: formatDate(maintenant) }),
      sections: [
        {
          feuille: t('editions.feuilles.liste'),
          nouvellePage: false,
          colonnes: [
            this.col('numero', langue, 'nombre', '9mm'),
            this.col('matricule', langue, 'texte', '21mm'),
            this.col('nomsPrenoms', langue),
            this.col('formation', langue, 'texte', '15mm'),
            this.col('nature', langue, 'texte', '22mm'),
            this.col('tranche', langue, 'nombre', '12mm'),
            this.col('banque', langue, 'texte', '18mm'),
            this.col('numeroRecu', langue, 'texte', '18mm'),
            this.col('datePaiement', langue, 'date', '18mm'),
            this.col('montant', langue, 'montant', '20mm'),
          ],
          lignes,
          resume: this.resume(
            [
              traduire('editions.nombrePaiements', langue, { n: lignes.length }),
              traduire('editions.total', langue, { montant: formatNombre(total, langue) }),
            ],
            exclues,
            langue,
          ),
        },
      ],
    };
  }

  // ─── LISTE_AUTORISES (E-03, É-08 critère 3) : autorisés, puis non autorisés sur une nouvelle page ───

  private async autorises(
    p: FiltresFormation & { semestre: 1 | 2 },
    { langue, maintenant, publie }: Construction,
  ): Promise<DocumentListe> {
    const annee = await this.annees.anneeOuOuverte(p.annee);
    const t = (cle: string) => traduire(cle, langue);
    const a = await this.autorisations.lister({
      annee: annee.id,
      semestre: p.semestre,
      formation: p.formation,
      niveau: p.niveau,
      specialite: p.specialite,
    });
    const colonnes: Colonne[] = [
      this.col('numero', langue, 'nombre', '10mm'),
      this.col('matricule', langue, 'texte', '24mm'),
      this.col('nomsPrenoms', langue),
      this.col('totalPaye', langue, 'montant', '22mm'),
      this.col('seuil', langue, 'montant', '20mm'),
      this.col('resteAPayer', langue, 'montant', '22mm'),
      this.col('moratoire', langue, 'texte', '38mm'),
    ];
    const { gardees, exclues } = await this.exclureRetenues(
      a.elements.map((e) => e.inscriptionId),
      publie,
    );
    const lignes = (autorise: boolean): Cellule[][] =>
      a.elements
        .filter((e) => e.autorise === autorise && gardees.has(e.inscriptionId))
        .map((e, n) => [
          n + 1,
          e.matricule,
          `${e.noms} ${e.prenoms}`.trim(),
          e.totalDroits,
          e.seuil,
          e.resteAPayer,
          e.moratoire
            ? traduire('editions.autorises.moratoire', langue, {
                reference: e.moratoire.referenceDecision,
                echeance: formatDate(new Date(e.moratoire.echeance)),
              })
            : null,
        ]);
    const [oui, non] = [lignes(true), lignes(false)];
    const cartouche = await this.cartouche(annee, p, langue);
    cartouche.splice(cartouche.length - 1, 0, {
      libelle: this.etiquette('semestre', langue),
      valeur: String(p.semestre),
    });
    return {
      titre: t('editions.titres.LISTE_AUTORISES'),
      libelleType: t('editions.libelles.LISTE_AUTORISES'),
      cartouche,
      dateEdition: traduire('editions.editionDuHeure', langue, {
        date: formatDate(maintenant),
        heure: formatHeure(maintenant),
      }),
      sections: [
        {
          feuille: t('editions.feuilles.liste'),
          nouvellePage: false,
          colonnes,
          lignes: oui,
          resume: [traduire('editions.effectif', langue, { n: oui.length })],
        },
        {
          titre: t('editions.autorises.partieNonAutorises'),
          feuille: t('editions.feuilles.nonAutorises'),
          nouvellePage: true,
          colonnes,
          lignes: non,
          resume: this.resume([traduire('editions.effectif', langue, { n: non.length })], exclues, langue),
        },
      ],
    };
  }

  // ─── FEUILLE_PRESENCE (décision du chef de produit du 18/12/2026) : émargement des inscrits à une épreuve ───

  // Demande : l'épreuve existe (404) et appartient à la session choisie (422).
  async verifierPresence(p: ParametresPresence): Promise<void> {
    const e = await this.prisma.client.epreuve.findUnique({ where: { id: p.epreuve }, select: { sessionId: true } });
    if (!e) throw erreurs.introuvable({ objet: 'Epreuve' });
    if (e.sessionId !== p.session)
      throw erreurs.regleMetier('erreurs.editions.epreuveHorsSession', {}, 'parametres.epreuve');
  }

  // Inscrits attendus à l'épreuve, même règle que la liste d'identification d'É-10 et le suivi de la session :
  // session normale, lignes de programme utilisable, non annulées ni dispensées, qui portent la matière (par son
  // code, toutes formations confondues) ; session de rattrapage, admis au rattrapage de la matière par la dernière
  // exécution du calcul de la session normale. Triés par nom ; la mention « Non autorisé à composer » vient du
  // service des autorisations (RG-08, RG-09, RG-29). Aucun numéro d'anonymat : les colonnes N° de table / copie et
  // Signature sont laissées vides pour l'émargement.
  private async presence(p: ParametresPresence, { langue, maintenant }: Construction): Promise<DocumentListe> {
    const db = this.prisma.client;
    const t = (cle: string, v?: Record<string, unknown>) => traduire(cle, langue, v);
    const e = await db.epreuve.findUnique({
      where: { id: p.epreuve },
      include: { session: { include: { annee: true } }, matiere: { include: { ue: true } }, salle: true },
    });
    if (!e) throw erreurs.introuvable({ objet: 'Epreuve' });
    const s = e.session;
    const ids = await this.inscritsEpreuve(s, e.codeMatiere);
    const inscriptions = await db.inscription.findMany({
      where: { id: { in: ids } },
      include: { etudiant: true, formation: { include: { niveau: true, filiere: true, specialite: true } } },
      orderBy: [{ etudiant: { noms: 'asc' } }, { etudiant: { prenoms: 'asc' } }, { etudiant: { matricule: 'asc' } }],
    });
    const autorisations = inscriptions.length
      ? await this.autorisations.autorisationsDe(
          s.anneeId,
          inscriptions.map((i) => i.id),
          s.semestre === 2 ? 2 : 1,
        )
      : new Map<string, { autorise: boolean }>();
    const nonAutorise = (id: string) => !(autorisations.get(id)?.autorise ?? false);
    const lignes: Cellule[][] = inscriptions.map((i, n) => [
      n + 1,
      i.etudiant.matricule,
      `${i.etudiant.noms} ${i.etudiant.prenoms}`.trim(),
      libelleFormation(i.formation),
      nonAutorise(i.id) ? t('editions.observations.nonAutorise') : null,
      null,
      null,
    ]);
    const formations = [...new Set(inscriptions.map((i) => libelleFormation(i.formation)))].sort();
    const vide = t('editions.cartouche.nonRenseigne');
    const nonAutorises = inscriptions.filter((i) => nonAutorise(i.id)).length;
    return {
      titre: t('editions.titres.FEUILLE_PRESENCE'),
      libelleType: t('editions.libelles.FEUILLE_PRESENCE'),
      cartouche: [
        { libelle: this.etiquette('anneeAcademique', langue), valeur: s.annee.libelle },
        { libelle: this.etiquette('semestre', langue), valeur: String(s.semestre) },
        { libelle: this.etiquette('session', langue), valeur: t(`editions.cartouche.sessions.${s.type}`) },
        { libelle: this.etiquette('formations', langue), valeur: formations.join(', ') || vide },
        { libelle: this.etiquette('ue', langue), valeur: this.intitule(e.matiere.ue, langue) },
        { libelle: this.etiquette('matiere', langue), valeur: this.intitule(e.matiere, langue) },
        { libelle: this.etiquette('dateEpreuve', langue), valeur: e.date ? formatDate(e.date) : vide },
        { libelle: this.etiquette('salle', langue), valeur: p.salle?.trim() || e.salle?.nom || vide },
      ],
      dateEdition: traduire('editions.editionDu', langue, { date: formatDate(maintenant) }),
      sections: [
        {
          feuille: t('editions.feuilles.liste'),
          nouvellePage: false,
          colonnes: [
            this.col('numero', langue, 'nombre', '9mm'),
            this.col('matricule', langue, 'texte', '22mm'),
            this.col('nomsPrenoms', langue),
            this.col('formation', langue, 'texte', '16mm'),
            this.col('observation', langue, 'texte', '28mm'),
            this.col('noTable', langue, 'texte', '22mm'),
            { ...this.col('signature', langue, 'texte', '30mm'), classe: 'emargement' },
          ],
          lignes,
          resume: [
            t('editions.presence.inscrits', { n: lignes.length }),
            ...(nonAutorises ? [t('editions.presence.nonAutorises', { n: nonAutorises })] : []),
            t('editions.presence.presents'),
          ],
        },
      ],
      // Signatures des surveillants, quand l'établissement n'a pas paramétré de signataires pour ce type (É-21).
      signatures: [1, 2].map((n) => ({ qualite: t('editions.presence.surveillant', { n }), nom: null })),
    };
  }

  private async inscritsEpreuve(
    s: { id: string; anneeId: string; semestre: number; type: 'NORMALE' | 'RATTRAPAGE' },
    codeMatiere: string,
  ): Promise<string[]> {
    const db = this.prisma.client;
    if (s.type === 'NORMALE') {
      const lignes = await db.ligneProgramme.findMany({
        where: lignesComposant(s.anneeId, s.semestre, codeMatiere),
        select: { inscriptionId: true },
      });
      return [...new Set(lignes.map((l) => l.inscriptionId))];
    }
    const normale = await db.session.findUnique({
      where: { anneeId_semestre_type: { anneeId: s.anneeId, semestre: s.semestre, type: 'NORMALE' } },
      select: { id: true },
    });
    const execution = normale
      ? await db.executionCalcul.findFirst({ where: { sessionId: normale.id }, orderBy: { numero: 'desc' } })
      : null;
    const admis = (execution?.admisRattrapage ?? []) as { inscriptionId: string; matiereIds: string[] }[];
    const deLaMatiere = new Set(
      (
        await db.matiere.findMany({
          where: { id: { in: [...new Set(admis.flatMap((a) => a.matiereIds))] }, code: codeMatiere },
          select: { id: true },
        })
      ).map((m) => m.id),
    );
    return [...new Set(admis.filter((a) => a.matiereIds.some((m) => deLaMatiere.has(m))).map((a) => a.inscriptionId))];
  }

  private intitule(x: Intitule, langue: Langue): string {
    return traduire('editions.cartouche.intitule', langue, {
      code: x.code,
      intitule: langue === 'EN' && x.intituleEn ? x.intituleEn : x.intitule,
      credits: formatNombre(Number(x.credits), langue),
    });
  }

  // ─── outils ───

  private resume(lignes: string[], exclues: number, langue: Langue): string[] {
    return exclues ? [...lignes, traduire('editions.nonPublies', langue, { n: exclues })] : lignes;
  }

  private col(cle: string, langue: Langue, type: Colonne['type'] = 'texte', largeur?: string): Colonne {
    return { libelle: traduire(`editions.colonnes.${cle}`, langue), type, ...(largeur ? { largeur } : {}) };
  }

  // Libellé du cartouche avec sa ponctuation, selon la langue : « Niveau : », « Level: ».
  private etiquette(cle: string, langue: Langue): string {
    return traduire('editions.cartouche.etiquette', langue, { libelle: traduire(`editions.cartouche.${cle}`, langue) });
  }

  private jour(iso: string): string {
    return formatDate(new Date(`${iso}T12:00:00.000Z`));
  }

  private filtreFormation(annee: AnneeAcademique, p: FiltresFormation): Prisma.FormationWhereInput {
    return {
      anneeId: annee.id,
      ...(p.formation ? { id: p.formation } : {}),
      ...(p.niveau ? { niveau: { code: p.niveau } } : {}),
      ...(p.specialite ? (p.specialite === '-' ? { specialiteId: null } : { specialite: { code: p.specialite } }) : {}),
    };
  }

  // Cartouche (fiche des listes § 3) : cycle, niveau, spécialité, année ; « Tous » quand le filtre est ouvert.
  private async cartouche(
    annee: AnneeAcademique,
    p: FiltresFormation,
    langue: Langue,
  ): Promise<DocumentListe['cartouche']> {
    const t = (cle: string) => traduire(cle, langue);
    let cycle = t('editions.cartouche.tous');
    let niveau = cycle;
    let specialite = cycle;
    if (p.formation) {
      const f = await this.prisma.client.formation.findUnique({
        where: { id: p.formation },
        include: { niveau: { include: { cycle: true } }, filiere: true, specialite: true },
      });
      if (!f) throw erreurs.introuvable({ objet: 'Formation' });
      cycle = intitule(f.niveau.cycle, langue);
      niveau = intitule(f.niveau, langue);
      specialite = intitule(f.specialite ?? f.filiere, langue);
    } else {
      if (p.niveau) {
        const n = await this.prisma.client.niveau.findUnique({ where: { code: p.niveau }, include: { cycle: true } });
        if (!n) throw erreurs.introuvable({ objet: 'Niveau' });
        cycle = intitule(n.cycle, langue);
        niveau = intitule(n, langue);
      }
      if (p.specialite === '-') specialite = t('editions.cartouche.sansSpecialite');
      else if (p.specialite) {
        const s = await this.prisma.client.specialite.findUnique({ where: { code: p.specialite } });
        if (!s) throw erreurs.introuvable({ objet: 'Specialite' });
        specialite = intitule(s, langue);
      }
    }
    return [
      { libelle: this.etiquette('cycle', langue), valeur: cycle },
      { libelle: this.etiquette('niveau', langue), valeur: niveau },
      { libelle: this.etiquette('specialite', langue), valeur: specialite },
      { libelle: this.etiquette('anneeAcademique', langue), valeur: annee.libelle },
    ];
  }
}

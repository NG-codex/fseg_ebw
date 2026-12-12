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
import { PrismaService } from '../prisma/prisma.service.js';
import { formatDate, formatHeure, formatNombre, type Cellule, type Colonne, type DocumentListe } from './gabarits.js';

interface FiltresFormation {
  annee?: string;
  formation?: string;
  niveau?: string;
  specialite?: string;
}

type Libelle = { libelle: string; libelleEn: string | null };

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
    type: Exclude<TypeEditionDisponible, 'RESULTATS_MATIERE' | 'NOTES_TD' | 'LISTE_ANONYMATS' | 'LISTE_NOTES_ANONYMAT'>,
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

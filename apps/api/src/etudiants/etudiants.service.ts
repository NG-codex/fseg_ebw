// Référentiel étudiants (É-06, I1-08) : recherche, fiche, coordonnées (F-08), saisie de secours (F-08 bis).
// Ce que chacun voit dépend de ses droits : paiements avec F-14, notes et résultats avec F-60 ; l'enseignant ne
// voit que les étudiants dont le programme porte une de ses matières (périmètre « matieres », RG-40, RG-19).
// L'identité n'est jamais modifiée ici (invariant 13, RG-35) ; le matricule jamais.
import { Injectable } from '@nestjs/common';
import type {
  CoordonneesEtudiant,
  EtudiantsRequete,
  LigneEtudiant,
  RequeteEtudiant,
  SaisieSecours,
} from '@fseg/contrats';
import type { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { HabilitationsService } from '../comptes/habilitations.service.js';
import { inscriptionDesMatieres } from '../enseignants/perimetre.js';
import { AutorisationsService } from '../inscriptions/autorisations.service.js';
import { AnneesService } from '../parametrage/annees.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

// F-10 : âge en années révolues à la date du jour.
export function age(dateNaissance: Date, maintenant = new Date()): number {
  let a = maintenant.getUTCFullYear() - dateNaissance.getUTCFullYear();
  const avant =
    maintenant.getUTCMonth() < dateNaissance.getUTCMonth() ||
    (maintenant.getUTCMonth() === dateNaissance.getUTCMonth() && maintenant.getUTCDate() < dateNaissance.getUTCDate());
  if (avant) a -= 1;
  return a;
}

const COORDONNEES = ['telephone', 'email', 'adresse', 'personneAPrevenir', 'telephonePrevenir'] as const;

@Injectable()
export class EtudiantsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
    private readonly habilitations: HabilitationsService,
    private readonly autorisations: AutorisationsService,
  ) {}

  private profils(): string[] {
    return contexteCourant()?.profils ?? [];
  }

  // Périmètre de l'enseignant (F-09, perimetre ENS : matieres) : filtre des inscriptions dont le programme porte une
  // de ses matières (RG-40, RG-19). null = aucune restriction ; un périmètre autre que « matieres » ne laisse rien voir.
  private perimetreInscriptions(): Prisma.InscriptionWhereInput | null {
    const perimetres = this.habilitations.perimetres(this.profils(), 'F-09', 'L');
    if (perimetres === null) return null;
    if (!perimetres.has('matieres')) return { id: { in: [] } };
    return inscriptionDesMatieres(contexteCourant()!.utilisateurId!);
  }

  async lister(
    r: EtudiantsRequete,
  ): Promise<{ elements: LigneEtudiant[]; total: number; inscrits: number; page: number; taille: number }> {
    const annee = await this.annees.anneeOuOuverte(r.annee);
    const perimetre = this.perimetreInscriptions();
    const voitPaiements = this.habilitations.autorise(this.profils(), 'F-14', 'L');

    // Recherche sans accents ni casse (É-06 critère 1) : extension unaccent de PostgreSQL.
    let idsRecherche: string[] | undefined;
    if (r.q) {
      const motif = `%${r.q.replace(/[%_\\]/g, (c) => `\\${c}`)}%`;
      const lignes = await this.prisma.client.$queryRaw<{ id: string }[]>`
        SELECT id FROM etudiant
        WHERE unaccent(lower(matricule || ' ' || noms || ' ' || prenoms || ' ' || prenoms || ' ' || noms)) LIKE unaccent(lower(${motif}))`;
      idsRecherche = lignes.map((l) => l.id);
    }
    const formation: Prisma.FormationWhereInput = {
      anneeId: annee.id,
      ...(r.niveau ? { niveau: { code: r.niveau } } : {}),
      ...(r.specialite ? (r.specialite === '-' ? { specialiteId: null } : { specialite: { code: r.specialite } }) : {}),
    };
    const filtreInscription = r.niveau || r.specialite || r.statut || perimetre;
    const where: Prisma.EtudiantWhereInput = {
      ...(idsRecherche ? { id: { in: idsRecherche } } : {}),
      ...(r.matricule ? { matricule: r.matricule } : {}),
      ...(r.sexe ? { sexe: r.sexe } : {}),
      ...(r.nationalite ? { nationalite: { equals: r.nationalite, mode: 'insensitive' } } : {}),
      ...(r.secours === 'true'
        ? { confirmeParImport: false }
        : r.secours === 'false'
          ? { confirmeParImport: true }
          : r.secours === 'A_VALIDER'
            ? { origine: 'SECOURS', secoursValideParId: null, confirmeParImport: false }
            : {}),
      ...(filtreInscription
        ? { inscriptions: { some: { formation, ...(r.statut ? { statut: r.statut } : {}), ...(perimetre ?? {}) } } }
        : {}),
    };
    const [champ, sens] = r.tri.split(':') as ['matricule' | 'noms', 'asc' | 'desc'];
    // En-tête de la liste (point 10.8-c) : « 15 étudiants, dont 4 inscrits en 2027-2028 ».
    const inscritsAnnee: Prisma.EtudiantWhereInput = {
      AND: [where, { inscriptions: { some: { formation: { anneeId: annee.id }, ...(perimetre ?? {}) } } }],
    };
    const [total, inscrits, etudiants] = await Promise.all([
      this.prisma.client.etudiant.count({ where }),
      this.prisma.client.etudiant.count({ where: inscritsAnnee }),
      this.prisma.client.etudiant.findMany({
        where,
        orderBy: champ === 'noms' ? [{ noms: sens }, { prenoms: sens }] : [{ matricule: sens }],
        skip: (r.page - 1) * r.taille,
        take: r.taille,
        include: {
          inscriptions: {
            where: { anneeLibelle: annee.libelle },
            include: {
              formation: { include: { niveau: true, filiere: true, specialite: true } },
              paiements: voitPaiements,
            },
          },
        },
      }),
    ]);
    const jeu = voitPaiements ? await this.annees.jeuReglesEnVigueur(annee.id) : null;
    return {
      elements: etudiants.map((e) => {
        const i = e.inscriptions[0];
        const paye =
          i?.paiements
            ?.filter((p) => p.statut === 'VALIDE' && p.nature === 'DROITS_UNIVERSITAIRES')
            .reduce((s, p) => s + p.montant, 0) ?? 0;
        return {
          id: e.id,
          matricule: e.matricule,
          noms: e.noms,
          prenoms: e.prenoms,
          dateNaissance: e.dateNaissance.toISOString().slice(0, 10),
          age: age(e.dateNaissance),
          sexe: e.sexe as 'M' | 'F',
          inscription: i
            ? {
                id: i.id,
                formation: `${i.formation.niveau.code} ${i.formation.specialite?.code ?? i.formation.filiere.code}`,
                niveau: i.formation.niveau.code,
                specialite: i.formation.specialite?.code ?? null,
                statut: i.statut,
              }
            : null,
          secoursNonConfirme: !e.confirmeParImport,
          paiement: voitPaiements && i && jeu ? { paye, total: jeu.parametres.droitsUniversitaires.total } : null,
        };
      }),
      total,
      inscrits,
      page: r.page,
      taille: r.taille,
    };
  }

  // Fiche (É-06) : identité, coordonnées, inscriptions ; paiements et autorisations avec F-14.
  async fiche(id: string) {
    const e = await this.prisma.client.etudiant.findUnique({
      where: { id },
      include: {
        inscriptions: {
          include: {
            formation: { include: { annee: true, niveau: true, filiere: true, specialite: true } },
            paiements: true,
          },
          orderBy: { date: 'desc' },
        },
      },
    });
    if (!e) throw erreurs.introuvable({ objet: 'Etudiant' });
    // Hors du périmètre de l'enseignant : 404 (on ne révèle pas l'existence de l'étudiant). Inscription de l'année
    // ouverte dont le programme porte une de ses matières.
    const annee = await this.annees.anneeOuOuverte();
    const perimetre = this.perimetreInscriptions();
    if (
      perimetre &&
      !(await this.prisma.client.inscription.count({
        where: { etudiantId: id, formation: { anneeId: annee.id }, ...perimetre },
      }))
    )
      throw erreurs.introuvable({ objet: 'Etudiant' });

    const voitPaiements = this.habilitations.autorise(this.profils(), 'F-14', 'L');
    const voitNotes = this.habilitations.autorise(this.profils(), 'F-60', 'L');
    const courante = e.inscriptions.find((i) => i.anneeLibelle === annee.libelle);
    let autorisation: { semestre1: unknown; semestre2: unknown } | null = null;
    if (voitPaiements && courante) {
      const [s1, s2] = await Promise.all(
        ([1, 2] as const).map((semestre) =>
          this.autorisations
            .lister({ semestre, formation: courante.formationId })
            .then((r) => r.elements.find((l) => l.inscriptionId === courante.id) ?? null),
        ),
      );
      autorisation = { semestre1: s1, semestre2: s2 };
    }
    const historique = await this.historique(id);
    return {
      id: e.id,
      matricule: e.matricule,
      version: e.version,
      origine: e.origine,
      identite: {
        noms: e.noms,
        prenoms: e.prenoms,
        dateNaissance: e.dateNaissance.toISOString().slice(0, 10),
        age: age(e.dateNaissance),
        lieuNaissance: e.lieuNaissance,
        sexe: e.sexe,
        nationalite: e.nationalite,
        region: e.region,
        departement: e.departement,
        natureBac: e.natureBac,
        anneeBac: e.anneeBac,
        mentionBac: e.mentionBac,
      },
      coordonnees: {
        telephone: e.telephone,
        email: e.email,
        adresse: e.adresse,
        personneAPrevenir: e.personneAPrevenir,
        telephonePrevenir: e.telephonePrevenir,
      },
      secours:
        e.origine === 'SECOURS'
          ? {
              motif: e.motifSecours,
              confirmeParImport: e.confirmeParImport,
              valideLe: e.secoursValideLe?.toISOString() ?? null,
            }
          : null,
      secoursNonConfirme: !e.confirmeParImport,
      inscriptions: e.inscriptions.map((i) => ({
        id: i.id,
        annee: i.anneeLibelle,
        formation: `${i.formation.niveau.code} ${i.formation.specialite?.code ?? i.formation.filiere.code}`,
        statut: i.statut,
        date: i.date.toISOString(),
        fraisAnnee: voitPaiements ? i.fraisMedicaux : undefined,
      })),
      paiements: voitPaiements
        ? e.inscriptions.flatMap((i) =>
            i.paiements.map((p) => ({
              id: p.id,
              annee: i.anneeLibelle,
              tranche: p.tranche,
              nature: p.nature,
              montant: p.montant,
              numeroRecu: p.numeroRecu,
              banque: p.banque,
              datePaiement: p.datePaiement.toISOString().slice(0, 10),
              statut: p.statut,
            })),
          )
        : null,
      autorisation,
      // Notes et résultats : arrivent avec la session d'examen (incrément 2) ; visibles avec F-60.
      resultats: voitNotes ? [] : null,
      ...historique,
    };
  }

  // Historique de la fiche (DA-68) : blocages et déblocages du matricule (F-69 L, RG-43) et corrections d'identité
  // (F-65 L, RG-35), lus dans leurs tables, avec le nom de l'auteur ; null sans le droit de lecture.
  private async historique(id: string) {
    const voitBlocages = this.habilitations.autorise(this.profils(), 'F-69', 'L');
    const voitCorrections = this.habilitations.autorise(this.profils(), 'F-65', 'L');
    const [blocages, corrections] = await Promise.all([
      voitBlocages
        ? this.prisma.client.blocageEtudiant.findMany({ where: { etudiantId: id }, orderBy: { bloqueLe: 'desc' } })
        : [],
      voitCorrections
        ? this.prisma.client.correctionIdentite.findMany({ where: { etudiantId: id }, orderBy: { creeLe: 'desc' } })
        : [],
    ]);
    const auteurs = new Set<string>();
    for (const b of blocages) [b.bloqueParId, b.valideParId, b.leveParId].forEach((a) => a && auteurs.add(a));
    for (const c of corrections) [c.demandeParId, c.traiteParId].forEach((a) => a && auteurs.add(a));
    const noms = new Map(
      (
        await this.prisma.client.utilisateur.findMany({
          where: { id: { in: [...auteurs] } },
          select: { id: true, nom: true, prenoms: true },
        })
      ).map((u) => [u.id, `${u.nom} ${u.prenoms}`.trim()]),
    );
    const nom = (a: string | null) => (a ? (noms.get(a) ?? null) : null);
    return {
      blocages: voitBlocages
        ? blocages.map((b) => ({
            id: b.id,
            motif: b.motif,
            referenceDecision: b.referenceDecision,
            bloqueLe: b.bloqueLe.toISOString(),
            bloquePar: nom(b.bloqueParId),
            validePar: nom(b.valideParId),
            levee: b.levee,
            motifLevee: b.motifLevee,
            leveLe: b.leveLe?.toISOString() ?? null,
            levePar: nom(b.leveParId),
          }))
        : null,
      corrections: voitCorrections
        ? corrections.map((c) => ({
            id: c.id,
            champ: c.champ,
            ancienneValeur: c.ancienneValeur,
            nouvelleValeur: c.nouvelleValeur,
            motif: c.motif,
            statut: c.statut,
            demandeLe: c.creeLe.toISOString(),
            demandePar: nom(c.demandeParId),
            traiteLe: c.traiteLe?.toISOString() ?? null,
            traitePar: nom(c.traiteParId),
            motifRejet: c.motifRejet,
          }))
        : null,
    };
  }

  // Requêtes de l'étudiant (F-39 L, onglet Requêtes de la fiche, DA-55), toutes sessions, les plus récentes d'abord.
  async requetes(id: string): Promise<RequeteEtudiant[]> {
    if (!(await this.prisma.client.etudiant.count({ where: { id } }))) throw erreurs.introuvable({ objet: 'Etudiant' });
    const lignes = await this.prisma.client.requete.findMany({
      where: { inscription: { etudiantId: id } },
      include: { session: { include: { annee: true } } },
      orderBy: { recueLe: 'desc' },
    });
    const matieres = new Map(
      (
        await this.prisma.client.matiere.findMany({
          where: { id: { in: [...new Set(lignes.map((l) => l.matiereId))] } },
          select: { id: true, code: true, intitule: true },
        })
      ).map((m) => [m.id, { code: m.code, intitule: m.intitule }]),
    );
    return lignes.map((l) => ({
      id: l.id,
      annee: l.session.annee.libelle,
      semestre: l.session.semestre,
      typeSession: l.session.type,
      matiere: matieres.get(l.matiereId) ?? null,
      motif: l.motif,
      statut: l.statut,
      decisionMotif: l.decisionMotif,
      recueLe: l.recueLe.toISOString(),
      traiteeLe: l.traiteeLe?.toISOString() ?? null,
    }));
  }

  // Coordonnées (F-08) : version vérifiée (invariant 10), ancienne et nouvelle valeur au journal.
  async modifierCoordonnees(id: string, d: CoordonneesEtudiant) {
    await this.prisma.client.$transaction(async (tx) => {
      const avant = await tx.etudiant.findUnique({ where: { id } });
      if (!avant) throw erreurs.introuvable({ objet: 'Etudiant' });
      const changes = Object.fromEntries(
        COORDONNEES.filter((c) => d[c] !== undefined && d[c] !== avant[c]).map((c) => [c, d[c] ?? null]),
      );
      const n = await tx.etudiant.updateMany({
        where: { id, version: d.version },
        data: { ...changes, version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      if (Object.keys(changes).length) {
        await this.audit.ecrire(tx, {
          action: 'ETUDIANT_COORDONNEES_MODIFIEES',
          objet: 'Etudiant',
          objetId: id,
          ancienneValeur: Object.fromEntries(
            Object.keys(changes).map((c) => [c, avant[c as (typeof COORDONNEES)[number]]]),
          ),
          nouvelleValeur: changes,
        });
      }
    });
    return this.fiche(id);
  }

  // Saisie de secours (F-08 bis E) : origine SECOURS, non confirmée par un import, en attente de validation RE.
  async saisirSecours(d: SaisieSecours) {
    const formation = await this.prisma.client.formation.findUnique({
      where: { id: d.formationId },
      include: { annee: true },
    });
    if (!formation || formation.annee.statut !== 'OUVERTE')
      throw erreurs.regleMetier('erreurs.etudiant.formationFermee', undefined, 'formationId');
    if (await this.prisma.client.etudiant.findUnique({ where: { matricule: d.matricule } })) {
      throw erreurs.regleMetier('erreurs.etudiant.matriculeExistant', { matricule: d.matricule }, 'matricule');
    }
    const { formationId, motif, ...identite } = d;
    const id = await this.prisma.client.$transaction(async (tx) => {
      const e = await tx.etudiant.create({
        data: { ...identite, origine: 'SECOURS', confirmeParImport: false, motifSecours: motif },
      });
      const i = await tx.inscription.create({
        data: { etudiantId: e.id, formationId, anneeLibelle: formation.annee.libelle },
      });
      await this.audit.ecrire(tx, {
        action: 'ETUDIANT_SECOURS_SAISI',
        objet: 'Etudiant',
        objetId: e.id,
        nouvelleValeur: { matricule: e.matricule, inscriptionId: i.id, formationId },
        motif,
      });
      return e.id;
    });
    return this.fiche(id);
  }

  // Validation d'une saisie de secours (F-08 bis V, responsable des examens).
  async validerSecours(id: string, version: number) {
    await this.prisma.client.$transaction(async (tx) => {
      const e = await tx.etudiant.findUnique({ where: { id } });
      if (!e) throw erreurs.introuvable({ objet: 'Etudiant' });
      if (e.origine !== 'SECOURS' || e.secoursValideParId) throw erreurs.etatInvalide({ origine: e.origine });
      // Quatre yeux (F-08 bis) : l'étudiant ne garde pas l'auteur de la saisie de secours ; le journal le donne.
      this.habilitations.exigerAutreAuteur(
        'F-08bis',
        await this.audit.auteurs(tx, 'Etudiant', id, ['ETUDIANT_SECOURS_SAISI']),
      );
      // Version lue (invariant 10) : condition de la mise à jour, une écriture concurrente n'en modifie aucune ligne.
      const n = await tx.etudiant.updateMany({
        where: { id, version },
        data: {
          secoursValideParId: contexteCourant()!.utilisateurId!,
          secoursValideLe: new Date(),
          version: { increment: 1 },
        },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      await this.audit.ecrire(tx, { action: 'ETUDIANT_SECOURS_VALIDE', objet: 'Etudiant', objetId: id });
    });
    return this.fiche(id);
  }
}

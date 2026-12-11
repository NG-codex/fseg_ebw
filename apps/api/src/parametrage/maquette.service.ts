// Maquette d'une année (É-03 ; F-02 formations, F-03 UE et matières) : structure des formations (RG-32),
// pondération par matière (RG-02, contrainte C4), crédits (RG-05, C5) et leur cohérence, contrôlée à la validation de
// la maquette. Dès qu'une note existe dans un semestre, crédits, pondérations et rattachements de ses UE et matières
// ne changent plus (RG-45 § 6) ; une année clôturée est en lecture seule. Chaque écriture est journalisée
// (MAQUETTE_MODIFIEE, É-03 critère 5) dans sa transaction et vérifie la version lue (invariant 10).
// Rien n'est supprimé : le retrait d'une UE ou d'une matière n'est pas proposé par l'API.
import { Injectable } from '@nestjs/common';
import type {
  Formation as FormationVue,
  FormationCreation,
  Maquette,
  MatiereCreation,
  MatiereModification,
  UeCreation,
  UeModification,
  ValidationMaquette,
} from '@fseg/contrats';
import { Prisma } from '../generated/prisma/client.js';
import { AuditService } from '../audit/audit.service.js';
import { contexteCourant } from '../commun/contexte.js';
import { erreurs } from '../commun/erreurs.js';
import { traduire } from '../commun/i18n.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { AnneesService } from './annees.service.js';

// RG-32 : les niveaux 1 et 2 sont un tronc commun, sans spécialité ; une spécialité à partir du niveau 3.
const DERNIER_NIVEAU_TRONC_COMMUN = 2;

const AVEC_STRUCTURE = {
  annee: true,
  niveau: { include: { cycle: true } },
  filiere: true,
  specialite: true,
  ues: { select: { credits: true } },
} satisfies Prisma.FormationInclude;
type FormationDetaillee = Prisma.FormationGetPayload<{ include: typeof AVEC_STRUCTURE }>;

// Affectation RESPONSABLE validée en cours (RG-40) : nom affiché dans la maquette et sur les PV.
const RESPONSABLE = {
  where: { role: 'RESPONSABLE', statut: 'VALIDEE', dateFin: null },
  include: { enseignant: true },
} satisfies Prisma.Matiere$affectationsArgs;

const libelle = (x: { code: string; libelle: string; libelleEn: string | null }) => ({
  code: x.code,
  libelle: x.libelle,
  libelleEn: x.libelleEn,
});

export const intituleFormation = (f: {
  niveau: { code: string };
  filiere: { code: string };
  specialite: { code: string } | null;
}) => `${f.niveau.code} ${f.specialite?.code ?? f.filiere.code}`;

// Structure d'une formation (RG-32), partagée par l'écran (É-03) et le paramétrage par fichier (É-27) : renvoie le
// premier problème (clé du message, paramètres, champ), ou null.
export function controleFormation(
  codes: { niveau: string; filiere: string; specialite: string | null },
  niveau: { ordre: number; cycle: { code: string; actif: boolean } } | null,
  filiere: { id: string; code: string } | null,
  specialite: { code: string; filiereId: string } | null,
): { cle: string; params: Record<string, unknown>; champ: string } | null {
  const inconnu = (code: string, champ: string) => ({
    cle: 'erreurs.formation.referenceInconnue',
    params: { code },
    champ,
  });
  if (!niveau) return inconnu(codes.niveau, 'niveau');
  if (!filiere) return inconnu(codes.filiere, 'filiere');
  if (codes.specialite && !specialite) return inconnu(codes.specialite, 'specialite');
  if (!niveau.cycle.actif)
    return { cle: 'erreurs.formation.cycleInactif', params: { cycle: niveau.cycle.code }, champ: 'niveau' };
  if (niveau.ordre <= DERNIER_NIVEAU_TRONC_COMMUN && specialite)
    return { cle: 'erreurs.formation.troncCommun', params: { niveau: codes.niveau }, champ: 'specialite' };
  if (niveau.ordre > DERNIER_NIVEAU_TRONC_COMMUN && !specialite)
    return { cle: 'erreurs.formation.specialiteRequise', params: { niveau: codes.niveau }, champ: 'specialite' };
  if (specialite && specialite.filiereId !== filiere.id)
    return {
      cle: 'erreurs.formation.specialiteFiliere',
      params: { specialite: specialite.code, filiere: filiere.code },
      champ: 'specialite',
    };
  return null;
}

const somme = (valeurs: Prisma.Decimal[]) => valeurs.reduce((s, v) => s.plus(v), new Prisma.Decimal(0));

@Injectable()
export class MaquetteService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
    private readonly annees: AnneesService,
  ) {}

  private vueFormation(f: FormationDetaillee): FormationVue {
    return {
      id: f.id,
      anneeId: f.anneeId,
      cycle: libelle(f.niveau.cycle),
      niveau: { ...libelle(f.niveau), ordre: f.niveau.ordre },
      filiere: libelle(f.filiere),
      specialite: f.specialite ? libelle(f.specialite) : null,
      intitule: intituleFormation(f),
      credits: somme(f.ues.map((u) => u.credits)).toString(),
      ues: f.ues.length,
      maquetteValideeLe: f.maquetteValideeLe?.toISOString() ?? null,
      version: f.version,
    };
  }

  // GET /formations?annee= (F-02 L) : formations de l'année (par défaut l'année ouverte), triées pour l'arbre.
  async listerFormations(anneeId?: string): Promise<FormationVue[]> {
    const annee = await this.annees.anneeOuOuverte(anneeId);
    const formations = await this.prisma.client.formation.findMany({
      where: { anneeId: annee.id },
      include: AVEC_STRUCTURE,
    });
    return formations
      .map((f) => this.vueFormation(f))
      .sort((a, b) => a.niveau.ordre - b.niveau.ordre || a.intitule.localeCompare(b.intitule));
  }

  // POST /formations (F-02 E, RG-32) : (année, niveau, filière, spécialité éventuelle), unique dans l'année.
  async creerFormation(d: FormationCreation): Promise<FormationVue> {
    const annee = await this.annees.anneeOuOuverte(d.anneeId);
    this.annees.exigerModifiable(annee);
    const niveau = await this.prisma.client.niveau.findUnique({ where: { code: d.niveau }, include: { cycle: true } });
    const filiere = await this.prisma.client.filiere.findUnique({ where: { code: d.filiere } });
    const specialite = d.specialite
      ? await this.prisma.client.specialite.findUnique({ where: { code: d.specialite } })
      : null;
    const probleme = controleFormation({ ...d, specialite: d.specialite ?? null }, niveau, filiere, specialite);
    if (probleme || !niveau || !filiere) throw erreurs.regleMetier(probleme!.cle, probleme!.params, probleme!.champ);
    const cle = { anneeId: annee.id, niveauId: niveau.id, filiereId: filiere.id, specialiteId: specialite?.id ?? null };
    const nom = intituleFormation({ niveau, filiere, specialite });
    if (await this.prisma.client.formation.findFirst({ where: cle }))
      throw erreurs.doublon('niveau', 'erreurs.formation.existante', { formation: nom });
    const f = await this.prisma.client.$transaction(async (tx) => {
      const cree = await tx.formation.create({ data: cle, include: AVEC_STRUCTURE });
      await this.journaliser(tx, 'Formation', cree.id, null, { ...cle, formation: nom });
      return cree;
    });
    return this.vueFormation(f);
  }

  // GET /formations/{id}/ues et /maquette (F-03 L) : UE par semestre, matières, responsables, cohérence.
  async maquette(formationId: string): Promise<Maquette> {
    const f = await this.prisma.client.formation.findUnique({
      where: { id: formationId },
      include: {
        ...AVEC_STRUCTURE,
        ues: {
          include: { matieres: { include: { affectations: RESPONSABLE }, orderBy: { code: 'asc' } } },
          orderBy: [{ semestre: 'asc' }, { code: 'asc' }],
        },
      },
    });
    if (!f) throw erreurs.introuvable({ objet: 'Formation' });
    const verrous = new Map<number, boolean>();
    for (const s of new Set(f.ues.map((u) => u.semestre)))
      verrous.set(s, await this.annees.notesExistent(f.anneeId, s));
    let sansResponsable = 0;
    const ues = f.ues.map((u) => {
      const creditsMatieres = somme(u.matieres.map((m) => m.credits));
      return {
        id: u.id,
        formationId: u.formationId,
        code: u.code,
        intitule: u.intitule,
        intituleEn: u.intituleEn,
        semestre: u.semestre,
        credits: u.credits.toString(),
        creditsMatieres: creditsMatieres.toString(),
        coherente: u.matieres.length > 0 && creditsMatieres.equals(u.credits),
        verrouillee: verrous.get(u.semestre)!,
        version: u.version,
        matieres: u.matieres.map((m) => {
          const r = m.affectations[0];
          if (!r) sansResponsable += 1;
          return {
            id: m.id,
            ueId: m.ueId,
            code: m.code,
            intitule: m.intitule,
            intituleEn: m.intituleEn,
            credits: m.credits.toString(),
            poidsEe: m.poidsEe,
            poidsTd: m.poidsTd,
            poidsTpe: m.poidsTpe,
            avecTd: m.avecTd,
            modeTd: m.modeTd,
            responsable: r
              ? {
                  affectationId: r.id,
                  enseignantId: r.enseignantId,
                  nom: r.enseignant.nom,
                  prenoms: r.enseignant.prenoms,
                  depuis: r.dateDebut.toISOString().slice(0, 10),
                }
              : null,
            version: m.version,
          };
        }),
      };
    });
    return { formation: this.vueFormation(f), sansResponsable, ues };
  }

  // POST /formations/{id}/ues (F-03 E)
  async creerUe(formationId: string, d: UeCreation): Promise<Maquette> {
    const f = await this.prisma.client.formation.findUnique({ where: { id: formationId }, include: { annee: true } });
    if (!f) throw erreurs.introuvable({ objet: 'Formation' });
    this.annees.exigerModifiable(f.annee);
    await this.exigerSemestreLibre(f.anneeId, d.semestre);
    if (await this.prisma.client.ue.findUnique({ where: { formationId_code: { formationId, code: d.code } } }))
      throw erreurs.doublon('code', 'erreurs.maquette.ueCodeExistant', { code: d.code });
    await this.prisma.client.$transaction(async (tx) => {
      const ue = await tx.ue.create({ data: { formationId, ...d } });
      await this.invaliderValidation(tx, formationId);
      await this.journaliser(tx, 'Ue', ue.id, null, { formationId, ...d });
    });
    return this.maquette(formationId);
  }

  // PATCH /ues/{id} (F-03 E) : code, crédits et semestre figés dès qu'une note existe dans le semestre.
  async modifierUe(id: string, d: UeModification): Promise<Maquette> {
    const avant = await this.prisma.client.ue.findUnique({
      where: { id },
      include: { formation: { include: { annee: true } } },
    });
    if (!avant) throw erreurs.introuvable({ objet: 'Ue' });
    this.annees.exigerModifiable(avant.formation.annee);
    const { version, ...champs } = d;
    const changes = Object.fromEntries(
      Object.entries(champs).filter(([c, v]) => {
        const actuel = avant[c as keyof typeof champs];
        return v !== undefined && String(v ?? '') !== String(actuel ?? '');
      }),
    ) as Partial<UeCreation>;
    if (changes.credits !== undefined && new Prisma.Decimal(changes.credits).equals(avant.credits))
      delete changes.credits;
    const structurels = ['code', 'credits', 'semestre'].filter((c) => c in changes);
    if (structurels.length) {
      await this.exigerSemestreLibre(avant.formation.anneeId, avant.semestre);
      if (changes.semestre) await this.exigerSemestreLibre(avant.formation.anneeId, changes.semestre);
    }
    if (
      changes.code &&
      (await this.prisma.client.ue.findUnique({
        where: { formationId_code: { formationId: avant.formationId, code: changes.code } },
      }))
    )
      throw erreurs.doublon('code', 'erreurs.maquette.ueCodeExistant', { code: changes.code });
    await this.prisma.client.$transaction(async (tx) => {
      const n = await tx.ue.updateMany({ where: { id, version }, data: { ...changes, version: { increment: 1 } } });
      if (n.count === 0) throw erreurs.versionPerimee();
      if (structurels.length) await this.invaliderValidation(tx, avant.formationId);
      await this.journaliser(tx, 'Ue', id, this.extraire(avant, changes), changes);
    });
    return this.maquette(avant.formationId);
  }

  // POST /ues/{id}/matieres (F-03 E) : code unique dans l'UE, pondération = 100 (RG-02, déjà contrôlée par le schéma).
  async creerMatiere(ueId: string, d: MatiereCreation): Promise<Maquette> {
    const ue = await this.prisma.client.ue.findUnique({
      where: { id: ueId },
      include: { formation: { include: { annee: true } } },
    });
    if (!ue) throw erreurs.introuvable({ objet: 'Ue' });
    this.annees.exigerModifiable(ue.formation.annee);
    await this.exigerSemestreLibre(ue.formation.anneeId, ue.semestre);
    if (await this.prisma.client.matiere.findUnique({ where: { ueId_code: { ueId, code: d.code } } }))
      throw erreurs.doublon('code', 'erreurs.maquette.matiereCodeExistant', { code: d.code });
    await this.prisma.client.$transaction(async (tx) => {
      const m = await tx.matiere.create({ data: { ueId, ...d, avecTd: d.poidsTd > 0 } }); // RG-03 : sans TD si %TD = 0
      await this.invaliderValidation(tx, ue.formationId);
      await this.journaliser(tx, 'Matiere', m.id, null, { ueId, ...d });
    });
    return this.maquette(ue.formationId);
  }

  // PATCH /matieres/{id} (F-03 E) : la somme des poids est recontrôlée sur les valeurs fusionnées ; crédits,
  // pondération et mode de TD figés dès qu'une note existe dans le semestre ; l'intitulé reste modifiable.
  async modifierMatiere(id: string, d: MatiereModification): Promise<Maquette> {
    const avant = await this.prisma.client.matiere.findUnique({
      where: { id },
      include: { ue: { include: { formation: { include: { annee: true } } } } },
    });
    if (!avant) throw erreurs.introuvable({ objet: 'Matiere' });
    this.annees.exigerModifiable(avant.ue.formation.annee);
    const { version, ...champs } = d;
    const changes = Object.fromEntries(
      Object.entries(champs).filter(
        ([c, v]) => v !== undefined && String(v ?? '') !== String(avant[c as keyof typeof champs] ?? ''),
      ),
    ) as Partial<MatiereCreation>;
    if (changes.credits !== undefined && new Prisma.Decimal(changes.credits).equals(avant.credits))
      delete changes.credits;
    const poids = {
      poidsEe: changes.poidsEe ?? avant.poidsEe,
      poidsTd: changes.poidsTd ?? avant.poidsTd,
      poidsTpe: changes.poidsTpe ?? avant.poidsTpe,
    };
    const total = poids.poidsEe + poids.poidsTd + poids.poidsTpe;
    if (total !== 100)
      throw erreurs.regleMetier('erreurs.maquette.ponderation', { code: avant.code, total }, 'poidsEe');
    const structurels = ['credits', 'poidsEe', 'poidsTd', 'poidsTpe', 'modeTd'].filter((c) => c in changes);
    if (structurels.length) await this.exigerSemestreLibre(avant.ue.formation.anneeId, avant.ue.semestre);
    await this.prisma.client.$transaction(async (tx) => {
      const n = await tx.matiere.updateMany({
        where: { id, version },
        data: { ...changes, avecTd: poids.poidsTd > 0, version: { increment: 1 } },
      });
      if (n.count === 0) throw erreurs.versionPerimee();
      if (structurels.length) await this.invaliderValidation(tx, avant.ue.formationId);
      await this.journaliser(tx, 'Matiere', id, this.extraire(avant, changes), changes);
    });
    return this.maquette(avant.ue.formationId);
  }

  // POST /formations/{id}/valider-maquette (F-03 E) : une UE sans matière est refusée (É-03 critère 7) ; les écarts
  // entre crédits déclarés et crédits des matières (RG-05) sont renvoyés et empêchent la validation (critère 6).
  async validerMaquette(formationId: string): Promise<ValidationMaquette> {
    const maquette = await this.maquette(formationId);
    const vides = maquette.ues.filter((u) => u.matieres.length === 0).map((u) => u.code);
    if (vides.length) throw erreurs.regleMetier('erreurs.maquette.ueSansMatiere', { ues: vides.join(', ') });
    const langue = contexteCourant()?.langue ?? 'FR';
    const ecarts = maquette.ues
      .filter((u) => !u.coherente)
      .map((u) => {
        const params = { ue: u.code, declares: u.credits, matieres: u.creditsMatieres };
        return { ueId: u.id, ...params, message: traduire('erreurs.maquette.ecartCredits', langue, params) };
      });
    if (!ecarts.length) {
      await this.prisma.client.$transaction(async (tx) => {
        await tx.formation.update({
          where: { id: formationId },
          data: {
            maquetteValideeLe: new Date(),
            maquetteValideeParId: contexteCourant()!.utilisateurId!,
            version: { increment: 1 },
          },
        });
        await this.audit.ecrire(tx, {
          action: 'MAQUETTE_VALIDEE',
          objet: 'Formation',
          objetId: formationId,
          nouvelleValeur: { credits: maquette.formation.credits },
        });
      });
    }
    return {
      formationId,
      valide: ecarts.length === 0,
      credits: maquette.formation.credits,
      ecarts,
      sansResponsable: maquette.sansResponsable,
    };
  }

  // RG-45 § 6 : aucune modification de structure dans un semestre où une note existe.
  private async exigerSemestreLibre(anneeId: string, semestre: number): Promise<void> {
    if (await this.annees.notesExistent(anneeId, semestre))
      throw erreurs.regleMetier('erreurs.maquette.semestreVerrouille', { semestre });
  }

  private async invaliderValidation(tx: Prisma.TransactionClient, formationId: string): Promise<void> {
    await tx.formation.update({
      where: { id: formationId },
      data: { maquetteValideeLe: null, maquetteValideeParId: null },
    });
  }

  private extraire(avant: object, changes: object): Record<string, unknown> {
    return Object.fromEntries(Object.keys(changes).map((c) => [c, (avant as Record<string, unknown>)[c]]));
  }

  private journaliser(
    tx: Prisma.TransactionClient,
    objet: string,
    objetId: string,
    ancienneValeur: unknown,
    nouvelleValeur: unknown,
  ): Promise<void> {
    return this.audit.ecrire(tx, {
      action: 'MAQUETTE_MODIFIEE',
      objet,
      objetId,
      ancienneValeur: ancienneValeur ?? undefined,
      nouvelleValeur,
    });
  }
}

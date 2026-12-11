// Jeu d'essai du circuit de l'examen (I1-12, I2-02, I2-04 à I2-06), isolé du jeu de développement : une année
// propre à chaque exécution (date de début ancienne : l'année ouverte par défaut reste celle du jeu de
// développement), deux formations qui partagent la matière MCOM, des étudiants dans chaque situation de RG-39.
import type { Prisma, PrismaClient } from '../../src/generated/prisma/client.js';
import { JEU_REGLES_PAR_DEFAUT } from '../../src/seed/jeu-regles-defaut.js';
import { semerEtablissement } from '../../src/seed/semer.js';
import { CYCLES, FILIERES, NIVEAUX, SPECIALITES } from '../../src/seed/referentiel.js';

export interface EtudiantEssai {
  matricule: string;
  noms: string;
  prenoms: string;
  inscriptionId: string;
  etudiantId: string;
}

export interface JeuExamen {
  anneeId: string;
  libelle: string;
  formationL1: string;
  formationL3: string;
  // E1 autorisé ; E2 non autorisé ; E3 redoublant (programme à valider) ; E4 L3 autorisé ; E5 acquis MA1 ;
  // E6 L3 (MA1 hors programme) ; E7 L1 autorisé (rattachement).
  e: Record<'E1' | 'E2' | 'E3' | 'E4' | 'E5' | 'E6' | 'E7', EtudiantEssai>;
  inconnu: string; // matricule sans étudiant
}

async function structure(db: PrismaClient) {
  for (const { code, ...c } of CYCLES) await db.cycle.upsert({ where: { code }, update: {}, create: { code, ...c } });
  const cycles = new Map((await db.cycle.findMany()).map((c) => [c.code, c.id]));
  for (const { code, cycle, ...n } of NIVEAUX)
    await db.niveau.upsert({ where: { code }, update: {}, create: { code, ...n, cycleId: cycles.get(cycle)! } });
  for (const f of FILIERES) await db.filiere.upsert({ where: { code: f.code }, update: {}, create: { ...f } });
  const filieres = new Map((await db.filiere.findMany()).map((f) => [f.code, f.id]));
  for (const s of SPECIALITES)
    await db.specialite.upsert({
      where: { code: s.code },
      update: {},
      create: { code: s.code, libelle: s.libelle, filiereId: filieres.get(s.filiere)! },
    });
  const niveau = async (code: string) => (await db.niveau.findUniqueOrThrow({ where: { code } })).id;
  const specialite = await db.specialite.findUniqueOrThrow({ where: { code: 'CCA' } });
  return {
    l1: await niveau('L1'),
    l3: await niveau('L3'),
    seg: filieres.get('SEG')!,
    ges: specialite.filiereId,
    cca: specialite.id,
  };
}

async function maquette(
  db: PrismaClient,
  formationId: string,
  ues: { code: string; semestre: number; matieres: string[] }[],
) {
  for (const u of ues) {
    const ue = await db.ue.create({
      data: {
        formationId,
        code: u.code,
        intitule: `UE ${u.code}`,
        semestre: u.semestre,
        credits: String(u.matieres.length * 3),
      },
    });
    for (const m of u.matieres)
      await db.matiere.create({ data: { ueId: ue.id, code: m, intitule: `Matière ${m}`, credits: '3' } });
  }
}

export async function creerJeuExamen(db: PrismaClient, auteurId: string): Promise<JeuExamen> {
  const s = await structure(db);
  // Les fins de saisie commandent une liste imprimée : il faut une version de l'établissement en vigueur, que la
  // base de test (migrations seules) n'a pas tant qu'aucune autre suite ne l'a créée.
  if (!(await db.etablissement.findFirst({ where: { enVigueur: true } })))
    await semerEtablissement(db, auteurId, auteurId);
  const suffixe = Date.now().toString(36).toUpperCase().slice(-7);
  const libelle = `EX-${suffixe}`;
  const annee = await db.anneeAcademique.create({
    data: { libelle, dateDebut: new Date('2001-10-01'), dateFin: new Date('2002-09-30') },
  });
  await db.jeuRegles.create({
    data: {
      anneeId: annee.id,
      version: 1,
      parametres: JEU_REGLES_PAR_DEFAUT as unknown as Prisma.InputJsonValue,
      dateEffet: new Date('2001-10-01'),
      creeParId: auteurId,
      valideParId: auteurId,
      statut: 'VALIDE',
    },
  });
  const l1 = await db.formation.create({ data: { anneeId: annee.id, niveauId: s.l1, filiereId: s.seg } });
  const l3 = await db.formation.create({
    data: { anneeId: annee.id, niveauId: s.l3, filiereId: s.ges, specialiteId: s.cca },
  });
  await maquette(db, l1.id, [
    { code: 'UE1A', semestre: 1, matieres: ['MA1', 'MCOM'] },
    { code: 'UE1B', semestre: 2, matieres: ['MS2'] },
  ]);
  await maquette(db, l3.id, [{ code: 'UE3A', semestre: 1, matieres: ['MCOM', 'MB3'] }]);

  let n = 0;
  const etudiant = async (
    formationId: string,
    o: { statut?: 'NOUVEAU' | 'REDOUBLANT'; paye: boolean },
  ): Promise<EtudiantEssai> => {
    n += 1;
    const matricule = `X${suffixe}${n}`;
    const noms = `ESSAI${n}`;
    const prenoms = `Candidat ${suffixe}`;
    const e = await db.etudiant.create({
      data: {
        matricule,
        noms,
        prenoms,
        dateNaissance: new Date('2004-01-01'),
        lieuNaissance: 'Ebolowa',
        sexe: 'F',
        nationalite: 'Camerounaise',
        origine: 'IMPORT',
      },
    });
    const i = await db.inscription.create({
      data: {
        etudiantId: e.id,
        formationId,
        anneeLibelle: libelle,
        statut: o.statut ?? 'NOUVEAU',
        fraisMedicaux: o.paye ? 'PAYES' : 'NON_PAYES',
      },
    });
    if (o.paye)
      await db.paiement.create({
        data: {
          inscriptionId: i.id,
          tranche: 1,
          montant: 50000,
          datePaiement: new Date('2001-10-05'),
          numeroRecu: `EX-${matricule}`,
          banque: 'Banque essai',
          saisiParId: auteurId,
        },
      });
    return { matricule, noms, prenoms, inscriptionId: i.id, etudiantId: e.id };
  };

  const e = {
    E1: await etudiant(l1.id, { paye: true }),
    E2: await etudiant(l1.id, { paye: false }),
    E3: await etudiant(l1.id, { statut: 'REDOUBLANT', paye: true }),
    E4: await etudiant(l3.id, { paye: true }),
    E5: await etudiant(l1.id, { paye: true }),
    E6: await etudiant(l3.id, { paye: true }),
    E7: await etudiant(l1.id, { paye: true }),
  };
  // E5 a acquis MA1 une année précédente (acquis historique validé, RG-20, RG-26).
  await db.acquis.create({
    data: {
      etudiantId: e.E5.etudiantId,
      niveau: 'MATIERE',
      code: 'MA1',
      anneeLibelle: 'EX-ANTERIEURE',
      noteFinale: '12',
      origine: 'HISTORIQUE',
      referencePv: 'PV-ESSAI',
      valideParId: auteurId,
      creeParId: auteurId,
    },
  });
  return { anneeId: annee.id, libelle, formationL1: l1.id, formationL3: l3.id, e, inconnu: `Z${suffixe}99` };
}

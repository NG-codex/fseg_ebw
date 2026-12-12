// Outils des tests du paramétrage (É-03, É-04, É-19) : la base de test n'est jamais vidée entre deux exécutions,
// chaque test travaille donc dans une année académique neuve, de libellé tiré au hasard (en préparation, sans
// incidence sur l'année ouverte du jeu de données), et y crée ses propres notes quand il en a besoin.
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import type { Annee } from '@fseg/contrats';
import type { PrismaClient } from '../../src/generated/prisma/client.js';

// Crée une année « AAAA-AAAA » libre (de 2100 à 8999), en préparation.
export async function nouvelleAnnee(app: INestApplication, cookie: string): Promise<Annee> {
  for (;;) {
    const a = 2100 + Math.floor(Math.random() * 6900);
    const r = await request(app.getHttpServer())
      .post('/api/v1/annees')
      .set('Cookie', cookie)
      .send({ libelle: `${a}-${a + 1}`, dateDebut: `${a}-10-01`, dateFin: `${a + 1}-09-30` });
    if (r.status === 201) return r.body as Annee;
    if (r.status !== 409) throw new Error(`Création de l'année impossible : ${r.status} ${JSON.stringify(r.body)}`);
  }
}

// Enregistre une note de TD dans la matière (étudiant fictif inscrit dans la formation) : le semestre et l'année
// ont alors « des notes » (RG-45 § 6, jeu de règles figé).
export async function noter(db: PrismaClient, matiereId: string): Promise<void> {
  const m = await db.matiere.findUniqueOrThrow({
    where: { id: matiereId },
    include: { ue: { include: { formation: { include: { annee: true } } } } },
  });
  const matricule = `98EM${String(Math.floor(Math.random() * 10000)).padStart(4, '0')}T`;
  const etudiant = await db.etudiant.upsert({
    where: { matricule },
    update: {},
    create: {
      matricule,
      noms: 'NOTE',
      prenoms: 'Test',
      dateNaissance: new Date('2004-01-01'),
      lieuNaissance: 'Ebolowa',
      sexe: 'F',
      nationalite: 'Camerounaise',
      origine: 'IMPORT',
    },
  });
  const libelle = m.ue.formation.annee.libelle;
  const inscription = await db.inscription.upsert({
    where: { etudiantId_anneeLibelle: { etudiantId: etudiant.id, anneeLibelle: libelle } },
    update: {},
    create: { etudiantId: etudiant.id, formationId: m.ue.formationId, anneeLibelle: libelle },
  });
  await db.noteTd.create({
    data: {
      inscriptionId: inscription.id,
      matiereId,
      version: 1,
      presenceParticipation: '6',
      controleContinu: '9',
      total: '15',
      auteurId: 'test',
    },
  });
}

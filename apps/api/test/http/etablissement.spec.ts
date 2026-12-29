// É-21 identité de l'établissement (I1-05, F-57) : circuit brouillon → soumise → validée, une seule version en
// vigueur (C8), logos (critère 3), en-tête long (critère 4), disposition par défaut (critère 7), pied de page et
// signataires par type de document pour l'aperçu (critères 9 et 10), en-tête public de la page de connexion.
import type { NestExpressApplication } from '@nestjs/platform-express';
import request from 'supertest';
import type { PrismaClient } from '../../src/generated/prisma/client.js';
import { demarrerApplicationTest } from './application-test.js';
import { clientAdmin, connecter, preparerCompte } from './comptes-test.js';
import { jpeg, png } from './images-test.js';

let app: NestExpressApplication;
let db: PrismaClient;
let gs = '';
let rf = '';
let re = '';
let gsrf = ''; // cumul GS + RF : saisit (E) et valide (V) F-57
const http = () => request(app.getHttpServer());

const RELEVE = {
  fr: "Il n'est délivré qu'un seul exemplaire du présent relevé. Toute rature ou surcharge l'annule.",
  en: 'Only one copy of this transcript is issued. Any erasure renders it void.',
};

// Contenu d'un brouillon ; date d'effet : maintenant (en vigueur dès la validation).
function contenu(surcharge: Record<string, unknown> = {}) {
  return {
    nomUniversiteFr: "Université d'Ebolowa",
    nomUniversiteEn: 'The University of Ebolowa',
    nomFaculteFr: 'Faculté des sciences économiques et de gestion',
    nomFaculteEn: 'Faculty of Economics and Management',
    sigleUniversite: 'ueb',
    sigleFaculte: 'FSEG',
    lignesEnteteFr: ['RÉPUBLIQUE DU CAMEROUN', 'Paix – Travail – Patrie'],
    lignesEnteteEn: ['REPUBLIC OF CAMEROON', 'Peace – Work – Fatherland'],
    coordonneesEntete: 'BP 118 Ebolowa | Tél. 000 000 000 (fictif)',
    lignesPiedFr: ['BP 755 Ebolowa – Tél. : (+237) 222 00 00 00'],
    lignesPiedEn: ['PO Box 755 Ebolowa – Tel.: (+237) 222 00 00 00'],
    mentionsPiedParType: { RELEVE_NOTES: RELEVE },
    signataires: {
      PV_SYNTHESE_SEMESTRIELLE: [{ qualite: 'Le Doyen', qualiteEn: 'The Dean' }],
      RELEVE_NOTES: [
        { qualite: 'Service des diplômes (visa)', qualiteEn: 'Certificates office (visa)', nom: null },
        { qualite: 'Le Doyen', qualiteEn: 'The Dean', nom: 'Pr. Essono M.' },
      ],
    },
    dateEffet: new Date().toISOString(),
    ...surcharge,
  };
}

function deposer(image: Buffer, nom = 'logo.png') {
  return http().post('/api/v1/etablissement/logos').set('Cookie', gs).attach('fichier', image, nom);
}

async function brouillon(surcharge: Record<string, unknown> = {}) {
  return (await http().post('/api/v1/etablissement/versions').set('Cookie', gs).send(contenu(surcharge)).expect(201))
    .body;
}

beforeAll(async () => {
  db = clientAdmin();
  app = await demarrerApplicationTest({ CONNEXIONS_PAR_MINUTE_ET_IP: '10000' });
  await preparerCompte(db, 'test.gs.etab', { profils: ['GS'] });
  await preparerCompte(db, 'test.rf.etab', { profils: ['RF'] });
  await preparerCompte(db, 'test.re.etab', { profils: ['RE'] });
  await preparerCompte(db, 'test.gsrf.etab', { profils: ['GS', 'RF'] });
  gs = await connecter(app, 'test.gs.etab');
  rf = await connecter(app, 'test.rf.etab');
  re = await connecter(app, 'test.re.etab');
  gsrf = await connecter(app, 'test.gsrf.etab');
}, 60_000);
afterAll(async () => {
  await app.close();
  await db.$disconnect();
});

describe('É-21 logos (critère 3)', () => {
  it('logo de 150 × 150 pixels refusé avec le message prévu', async () => {
    const r = await deposer(png(150, 150)).expect(422);
    expect(r.body).toMatchObject({
      code: 'REGLE_METIER',
      champ: 'fichier',
      message: 'Image trop petite : 300 × 300 pixels minimum pour une impression nette.',
    });
  });

  it('format autre que PNG ou JPEG refusé, quel que soit son nom ; fichier absent refusé', async () => {
    await deposer(Buffer.from('GIF89a, image refusée'), 'logo.png').expect(422);
    await http().post('/api/v1/etablissement/logos').set('Cookie', gs).expect(422);
  });

  it('fichier de plus de 2 Mo refusé (413)', async () => {
    const gros = Buffer.concat([png(400, 400), Buffer.alloc(2 * 1024 * 1024)]);
    expect((await deposer(gros).expect(413)).body.code).toBe('TROP_VOLUMINEUX');
  });

  it('PNG et JPEG de 300 × 300 pixels ou plus acceptés, journalisés et servis sans connexion', async () => {
    const r = await deposer(png(300, 300)).expect(201);
    expect(r.body).toMatchObject({ largeur: 300, hauteur: 300, url: `/api/v1/etablissement/logos/${r.body.fichier}` });
    expect(r.body.fichier).toMatch(/\.png$/);
    const j = await deposer(jpeg(600, 400), 'logo.jpg').expect(201);
    expect(j.body.fichier).toMatch(/\.jpg$/);
    const servi = await http().get(r.body.url).expect(200);
    expect(servi.headers['content-type']).toBe('image/png');
    expect((await http().get(j.body.url).expect(200)).headers['content-type']).toBe('image/jpeg');
    await http().get('/api/v1/etablissement/logos/..%2F..%2F.env').expect(404);
    await http().get('/api/v1/etablissement/logos/00000000-0000-4000-8000-000000000000.png').expect(404);
    expect(await db.journalAudit.count({ where: { objetId: r.body.fichier, action: 'LOGO_DEPOSE' } })).toBe(1);
  });
});

describe('É-21 contenu d’une version', () => {
  it('critère 4 : 8 lignes d’en-tête de 60 caractères acceptées et conservées telles quelles ; 9 lignes refusées', async () => {
    const lignes = Array.from({ length: 8 }, (_, i) => `${'É'.repeat(58)}${i}.`);
    const v = await brouillon({ lignesEnteteFr: lignes, lignesEnteteEn: lignes });
    expect(v.lignesEnteteFr).toEqual(lignes);
    expect(lignes.every((l) => l.length === 60)).toBe(true);
    await http()
      .post('/api/v1/etablissement/versions')
      .set('Cookie', gs)
      .send(contenu({ lignesEnteteFr: [...lignes, 'X'], lignesEnteteEn: [...lignes, 'X'] }))
      .expect(400);
    const appariees = await http()
      .post('/api/v1/etablissement/versions')
      .set('Cookie', gs)
      .send(contenu({ lignesEnteteEn: ['REPUBLIC OF CAMEROON'] }))
      .expect(400);
    expect(appariees.body.champ).toBe('lignesEnteteEn');
  });

  it('critère 7 : disposition par défaut « français à gauche, logo au centre, anglais à droite » ; sigles en majuscules', async () => {
    const v = await brouillon();
    expect(v).toMatchObject({
      disposition: 'TEXTE_LOGO_TEXTE',
      dispositionPied: 'DEUX_COLONNES',
      sigleUniversite: 'UEB',
      statut: 'BROUILLON',
      enVigueur: false,
      creePar: 'Test TEST.GS.ETAB',
    });
    expect(v.elementsPied.pagination).toEqual({ actif: true, position: 'DROITE' });
  });

  it('date d’effet passée et logo non déposé refusés (422)', async () => {
    const passee = await http()
      .post('/api/v1/etablissement/versions')
      .set('Cookie', gs)
      .send(contenu({ dateEffet: '2020-01-01' }))
      .expect(422);
    expect(passee.body.champ).toBe('dateEffet');
    const logo = await http()
      .post('/api/v1/etablissement/versions')
      .set('Cookie', gs)
      .send(contenu({ logoCentre: '00000000-0000-4000-8000-000000000000.png' }))
      .expect(422);
    expect(logo.body.champ).toBe('logoCentre');
  });

  it('critères 9 et 10 : aperçu du pied et des signataires selon le type de document choisi', async () => {
    const releve = await http()
      .post('/api/v1/etablissement/apercu')
      .set('Cookie', re)
      .send({ typeDocument: 'RELEVE_NOTES', contenu: contenu() })
      .expect(200);
    expect(releve.body.pied).toEqual({
      disposition: 'DEUX_COLONNES',
      lignesFr: ['BP 755 Ebolowa – Tél. : (+237) 222 00 00 00'],
      lignesEn: ['PO Box 755 Ebolowa – Tel.: (+237) 222 00 00 00'],
      mention: RELEVE,
      elements: [
        { element: 'pagination', position: 'DROITE' },
        { element: 'dateEdition', position: 'GAUCHE' },
        { element: 'referenceCalcul', position: 'GAUCHE' },
      ],
    });
    expect(releve.body.signataires.map((s: { qualite: string }) => s.qualite)).toEqual([
      'Service des diplômes (visa)',
      'Le Doyen',
    ]);
    expect(releve.body.entete).toMatchObject({ disposition: 'TEXTE_LOGO_TEXTE', logos: { centre: null } });
    const liste = await http()
      .post('/api/v1/etablissement/apercu')
      .set('Cookie', gs)
      .send({
        typeDocument: 'LISTE_ADMIS',
        contenu: contenu({
          dispositionPied: 'CENTREE',
          elementsPied: {
            empreinte: { actif: true, position: 'CENTRE' },
            pagination: { actif: false, position: 'DROITE' },
          },
        }),
      })
      .expect(200);
    expect(liste.body.pied).toMatchObject({ disposition: 'CENTREE', mention: null });
    expect(liste.body.pied.elements).toContainEqual({ element: 'empreinte', position: 'CENTRE' });
    expect(liste.body.pied.elements).not.toContainEqual(expect.objectContaining({ element: 'pagination' }));
    expect(liste.body.signataires).toEqual([]);
  });
});

describe('É-21 circuit des versions et version en vigueur (C8)', () => {
  it('brouillon modifiable (version vérifiée) → soumis → validé par RF : seule version en vigueur, servie à la page de connexion', async () => {
    const logo = (await deposer(png(512, 512)).expect(201)).body.fichier;
    const v = await brouillon({ logoCentre: logo });
    const modifie = await http()
      .patch(`/api/v1/etablissement/versions/${v.id}`)
      .set('Cookie', gs)
      .send({ ...contenu({ logoCentre: logo, coordonneesEntete: 'BP 118 Ebolowa' }), version: v.version })
      .expect(200);
    expect(modifie.body).toMatchObject({ coordonneesEntete: 'BP 118 Ebolowa', version: v.version + 1 });
    const perimee = await http()
      .patch(`/api/v1/etablissement/versions/${v.id}`)
      .set('Cookie', gs)
      .send({ ...contenu(), version: v.version })
      .expect(409);
    expect(perimee.body.code).toBe('VERSION_PERIMEE');
    await http().post(`/api/v1/etablissement/versions/${v.id}/valider`).set('Cookie', rf).send({}).expect(409);
    const soumise = await http()
      .post(`/api/v1/etablissement/versions/${v.id}/soumettre`)
      .set('Cookie', gs)
      .send({ version: modifie.body.version })
      .expect(200);
    expect(soumise.body).toMatchObject({ statut: 'SOUMISE' });
    expect(soumise.body.soumiseLe).not.toBeNull();
    await http()
      .patch(`/api/v1/etablissement/versions/${v.id}`)
      .set('Cookie', gs)
      .send({ ...contenu(), version: soumise.body.version })
      .expect(409);
    await http().post(`/api/v1/etablissement/versions/${v.id}/valider`).set('Cookie', gs).send({}).expect(403);
    const validee = await http()
      .post(`/api/v1/etablissement/versions/${v.id}/valider`)
      .set('Cookie', rf)
      .send({})
      .expect(200);
    expect(validee.body).toMatchObject({ statut: 'VALIDEE', enVigueur: true, validePar: 'Test TEST.RF.ETAB' });

    expect(await db.etablissement.count({ where: { enVigueur: true } })).toBe(1);
    const enVigueur = await http().get('/api/v1/etablissement').set('Cookie', re).expect(200);
    expect(enVigueur.body.id).toBe(v.id);
    const versions = await http().get('/api/v1/etablissement/versions').set('Cookie', re).expect(200);
    expect(versions.body[0].numero).toBeGreaterThan(versions.body.at(-1).numero);

    const publique = await http().get('/api/v1/etablissement/entete-public').expect(200);
    expect(publique.body).toMatchObject({
      sigleFaculte: 'FSEG',
      lignesEnteteEn: ['REPUBLIC OF CAMEROON', 'Peace – Work – Fatherland'],
      logos: { centre: `/api/v1/etablissement/logos/${logo}`, gauche: null },
    });
    expect(publique.body).not.toHaveProperty('creePar');
    expect(publique.body).not.toHaveProperty('signataires');
    const actions = (await db.journalAudit.findMany({ where: { objetId: v.id }, orderBy: { id: 'asc' } })).map(
      (l) => l.action,
    );
    expect(actions).toEqual([
      'ETABLISSEMENT_BROUILLON_CREE',
      'ETABLISSEMENT_BROUILLON_MODIFIE',
      'ETABLISSEMENT_SOUMIS',
      'ETABLISSEMENT_VALIDE',
      'ETABLISSEMENT_EN_VIGUEUR',
    ]);
  });

  it('date d’effet future : validée sans être en vigueur, puis en vigueur à la première lecture après la date', async () => {
    const demain = new Date(Date.now() + 86_400_000).toISOString();
    const v = await brouillon({ dateEffet: demain, sigleFaculte: 'FSEGX' });
    await http().post(`/api/v1/etablissement/versions/${v.id}/soumettre`).set('Cookie', gs).send({}).expect(200);
    const validee = await http()
      .post(`/api/v1/etablissement/versions/${v.id}/valider`)
      .set('Cookie', rf)
      .send({})
      .expect(200);
    expect(validee.body).toMatchObject({ statut: 'VALIDEE', enVigueur: false });
    expect((await http().get('/api/v1/etablissement').set('Cookie', gs).expect(200)).body.id).not.toBe(v.id);
    // La date d'effet arrive (les autres versions validées gardent une date d'effet antérieure, même si l'horloge
    // du poste a été recalée pendant les tests).
    const passee = new Date(Date.now() - 1000);
    await db.etablissement.updateMany({
      where: { statut: 'VALIDEE', id: { not: v.id }, dateEffet: { gte: passee } },
      data: { dateEffet: new Date(passee.getTime() - 3_600_000) },
    });
    await db.etablissement.update({ where: { id: v.id }, data: { dateEffet: passee } });
    const r = await http().get('/api/v1/etablissement/entete-public').expect(200);
    expect(r.body.sigleFaculte).toBe('FSEGX');
    const bascule = await db.journalAudit.findFirstOrThrow({
      where: { objetId: v.id, action: 'ETABLISSEMENT_EN_VIGUEUR' },
    });
    expect(bascule).toMatchObject({ motif: 'DATE_EFFET_ATTEINTE', utilisateurId: null });
    expect(await db.etablissement.count({ where: { enVigueur: true } })).toBe(1);
  });

  it('C8 : la base refuse une seconde version en vigueur', async () => {
    const v = await brouillon();
    await expect(db.etablissement.update({ where: { id: v.id }, data: { enVigueur: true } })).rejects.toThrow();
  });

  it('version inconnue : 404 ; soumettre une version déjà soumise : 409', async () => {
    await http()
      .post('/api/v1/etablissement/versions/00000000-0000-4000-8000-000000000000/soumettre')
      .set('Cookie', gs)
      .send({})
      .expect(404);
    const v = await brouillon();
    await http()
      .post(`/api/v1/etablissement/versions/${v.id}/soumettre`)
      .set('Cookie', gs)
      .send({ version: 99 })
      .expect(409);
    await http().post(`/api/v1/etablissement/versions/${v.id}/soumettre`).set('Cookie', gs).send({}).expect(200);
    await http().post(`/api/v1/etablissement/versions/${v.id}/soumettre`).set('Cookie', gs).send({}).expect(409);
  });
});

describe('É-21 quatre yeux (F-57) : une version n’est jamais validée par son auteur', () => {
  const valider = (id: string, cookie: string) =>
    http().post(`/api/v1/etablissement/versions/${id}/valider`).set('Cookie', cookie).send({});

  it('GS + RF crée et soumet : sa validation est refusée (422 memeAuteur), un autre RF valide', async () => {
    const v = (await http().post('/api/v1/etablissement/versions').set('Cookie', gsrf).send(contenu()).expect(201))
      .body;
    await http().post(`/api/v1/etablissement/versions/${v.id}/soumettre`).set('Cookie', gsrf).send({}).expect(200);
    const refus = await valider(v.id, gsrf).expect(422);
    expect(refus.body).toMatchObject({ code: 'REGLE_METIER', params: { fonction: 'F-57' } });
    expect(refus.body.message).toContain('quatre yeux');
    expect((await db.etablissement.findUniqueOrThrow({ where: { id: v.id } })).statut).toBe('SOUMISE');
    expect((await valider(v.id, rf).expect(200)).body.statut).toBe('VALIDEE');
  });

  it('GS + RF a seulement modifié le brouillon d’un autre : refusé aussi ; sans y avoir touché, il valide', async () => {
    const v = await brouillon();
    const modifie = await http()
      .patch(`/api/v1/etablissement/versions/${v.id}`)
      .set('Cookie', gsrf)
      .send({ ...contenu({ coordonneesEntete: 'BP 118 Ebolowa (modifié)' }), version: v.version })
      .expect(200);
    await http()
      .post(`/api/v1/etablissement/versions/${v.id}/soumettre`)
      .set('Cookie', gs)
      .send({ version: modifie.body.version })
      .expect(200);
    await valider(v.id, gsrf).expect(422);
    const w = await brouillon();
    await http().post(`/api/v1/etablissement/versions/${w.id}/soumettre`).set('Cookie', gs).send({}).expect(200);
    expect((await valider(w.id, gsrf).expect(200)).body.statut).toBe('VALIDEE');
  });
});

describe('É-21 renvoi en brouillon par une demande de correction de l’établissement (RG-57, F-77)', () => {
  const demander = (cookie: string, motif = 'Ligne d’en-tête erronée après RÉPUBLIQUE DU CAMEROUN') =>
    http()
      .post('/api/v1/demandes-correction')
      .set('Cookie', cookie)
      .send({ objet: 'ETABLISSEMENT', cible: 'Lignes d’en-tête', valeurProposee: 'RÉPUBLIQUE DU CAMEROUN', motif });
  const lire = async (id: string) =>
    ((await http().get('/api/v1/etablissement/versions').set('Cookie', gs).expect(200)).body as { id: string }[]).find(
      (v) => v.id === id,
    ) as unknown as Record<string, unknown> & { version: number; renvoi: Record<string, unknown> | null };

  it('la demande du Doyen renvoie la version soumise en brouillon : la scolarité la corrige, la soumet, le Doyen valide', async () => {
    const v = await brouillon({ lignesEnteteFr: ['RÉPUBLIQUE DU CAMEROUN n’importe quoi', 'Paix – Travail – Patrie'] });
    await http().post(`/api/v1/etablissement/versions/${v.id}/soumettre`).set('Cookie', gs).send({}).expect(200);
    const demande = (await demander(rf).expect(201)).body;

    const renvoyee = await lire(v.id);
    expect(renvoyee).toMatchObject({
      statut: 'BROUILLON',
      soumiseLe: null,
      enVigueur: false,
      renvoi: { demandeId: demande.id, numero: demande.numero, par: 'Test TEST.RF.ETAB' },
    });
    expect(renvoyee.renvoi?.motif).toBe('Ligne d’en-tête erronée après RÉPUBLIQUE DU CAMEROUN');
    const ligne = await db.journalAudit.findFirstOrThrow({ where: { objetId: v.id, action: 'ETABLISSEMENT_RENVOYE' } });
    expect(ligne).toMatchObject({ motif: 'Ligne d’en-tête erronée après RÉPUBLIQUE DU CAMEROUN' });
    expect(ligne.nouvelleValeur).toMatchObject({ statut: 'BROUILLON', demande: demande.numero });
    // Redevenue brouillon : le Doyen ne la valide plus en l’état.
    await http().post(`/api/v1/etablissement/versions/${v.id}/valider`).set('Cookie', rf).send({}).expect(409);

    const corrige = await http()
      .patch(`/api/v1/etablissement/versions/${v.id}`)
      .set('Cookie', gs)
      .send({ ...contenu(), version: renvoyee.version })
      .expect(200);
    expect(corrige.body.lignesEnteteFr).toEqual(['RÉPUBLIQUE DU CAMEROUN', 'Paix – Travail – Patrie']);
    await http()
      .post(`/api/v1/etablissement/versions/${v.id}/soumettre`)
      .set('Cookie', gs)
      .send({ version: corrige.body.version })
      .expect(200);
    const validee = await http().post(`/api/v1/etablissement/versions/${v.id}/valider`).set('Cookie', rf).send({});
    expect(validee.status).toBe(200);
    expect(validee.body).toMatchObject({ statut: 'VALIDEE', renvoi: { numero: demande.numero } });
    // La scolarité marque ensuite la demande traitée.
    const traitee = await http()
      .post(`/api/v1/demandes-correction/${demande.id}/traiter`)
      .set('Cookie', gs)
      .send({ version: demande.version });
    expect(traitee.status).toBe(200);
    expect(traitee.body.statut).toBe('TRAITEE');
  });

  it('sans version soumise, la demande vise la version en vigueur : un brouillon reste un brouillon, sans renvoi', async () => {
    const v = await brouillon();
    await demander(rf).expect(201);
    expect(await lire(v.id)).toMatchObject({ statut: 'BROUILLON', renvoi: null });
    expect(await db.journalAudit.count({ where: { objetId: v.id, action: 'ETABLISSEMENT_RENVOYE' } })).toBe(0);
  });

  it('la scolarité, sans F-77 E, ne dépose pas : la version soumise ne bouge pas', async () => {
    const v = await brouillon();
    await http().post(`/api/v1/etablissement/versions/${v.id}/soumettre`).set('Cookie', gs).send({}).expect(200);
    await demander(gs).expect(403);
    expect((await lire(v.id)).statut).toBe('SOUMISE');
  });
});

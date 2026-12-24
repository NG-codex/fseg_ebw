import { describe, expect, it } from 'vitest';
import {
  DemandeEditionSchema,
  EditionCreeeSchema,
  EditionSchema,
  EntreeCatalogueSchema,
  FormatEditionSchema,
  ListeEditionsRequeteSchema,
  ParametresListeAutorisesSchema,
  ParametresListeEpreuveSchema,
  ParametresFeuillePresenceSchema,
  ParametresPvFormationSchema,
  ParametresPvSemestrielSchema,
  ParametresPvAnnuelSchema,
  MOTIFS_MANQUE_PV,
  ParametresCertificatScolariteSchema,
  ParametresNotesTdSchema,
  ParametresRecuPaiementSchema,
  ParametresReleveNotesSchema,
  ParametresListeEtudiantsSchema,
  ParametresListePaiementsSchema,
  TypeEditionDisponibleSchema,
  VerificationEditionSchema,
  VerificationRequeteSchema,
} from './editions.js';
import { TacheSchema } from './taches.js';

describe('contrats du centre des éditions (É-17)', () => {
  it('TypeEditionDisponibleSchema : les trois listes de l’incrément 1', () => {
    expect(TypeEditionDisponibleSchema.safeParse('LISTE_AUTORISES').success).toBe(true);
    expect(TypeEditionDisponibleSchema.safeParse('RESULTATS_MATIERE').success).toBe(true);
    expect(TypeEditionDisponibleSchema.safeParse('PV_UE').success).toBe(false);
  });

  it('listes de contrôle de la session (I2-09) : types et paramètres stricts', () => {
    for (const t of ['NOTES_TD', 'LISTE_ANONYMATS', 'LISTE_NOTES_ANONYMAT'])
      expect(TypeEditionDisponibleSchema.safeParse(t).success).toBe(true);
    const id = '00000000-0000-4000-8000-000000000000';
    expect(ParametresNotesTdSchema.safeParse({ matiere: id }).success).toBe(true);
    expect(ParametresNotesTdSchema.safeParse({ matiere: 'MA1' }).success).toBe(false);
    expect(ParametresListeEpreuveSchema.safeParse({ epreuve: id }).success).toBe(true);
    expect(ParametresListeEpreuveSchema.safeParse({ epreuve: id, reimpression: 1 }).success).toBe(false);
  });

  it('FormatEditionSchema : pdf ou xlsx, casse indifférente', () => {
    expect(FormatEditionSchema.parse('XLSX')).toBe('xlsx');
    expect(FormatEditionSchema.parse('pdf')).toBe('pdf');
    expect(FormatEditionSchema.safeParse('docx').success).toBe(false);
    expect(FormatEditionSchema.safeParse(1).success).toBe(false);
  });

  it('DemandeEditionSchema : valeurs par défaut (français, provisoire, PDF)', () => {
    expect(DemandeEditionSchema.parse({ type: 'LISTE_ETUDIANTS' })).toEqual({
      type: 'LISTE_ETUDIANTS',
      parametres: {},
      langue: 'fr',
      definitive: false,
      format: 'pdf',
    });
    expect(DemandeEditionSchema.safeParse({ type: 'LISTE_ETUDIANTS', langue: 'de' }).success).toBe(false);
  });

  it('paramètres des listes : filtres stricts, semestre 1 ou 2, période cohérente', () => {
    expect(ParametresListeEtudiantsSchema.safeParse({ niveau: 'L1' }).success).toBe(true);
    expect(ParametresListeEtudiantsSchema.safeParse({ inconnu: 1 }).success).toBe(false);
    expect(ParametresListeAutorisesSchema.parse({ semestre: '2' }).semestre).toBe(2);
    expect(ParametresListeAutorisesSchema.safeParse({ semestre: 3 }).success).toBe(false);
    expect(ParametresListePaiementsSchema.safeParse({ du: '2026-10-01', au: '2026-12-31' }).success).toBe(true);
    expect(ParametresListePaiementsSchema.safeParse({ du: '2026-10-01' }).success).toBe(true);
    const inverse = ParametresListePaiementsSchema.safeParse({ du: '2026-12-31', au: '2026-10-01' });
    expect(inverse.success).toBe(false);
    expect(inverse.error?.issues[0]?.message).toBe('erreurs.editions.periode');
    expect(ParametresListePaiementsSchema.safeParse({ du: '01/10/2026' }).success).toBe(false);
  });

  it('formes renvoyées : édition, catalogue, tâche, vérification', () => {
    expect(EditionCreeeSchema.safeParse({ editionId: 'e', tacheId: 't' }).success).toBe(true);
    expect(
      EditionSchema.safeParse({
        id: 'e',
        type: 'LISTE_ETUDIANTS',
        libelle: 'Liste des étudiants',
        parametres: { niveau: 'L1' },
        langue: 'fr',
        format: 'pdf',
        definitive: true,
        statut: 'DEFINITIVE',
        reference: 'FSEG-LST-2026-0001',
        empreinte: 'a'.repeat(64),
        versionEntete: 1,
        auteur: 'Test',
        creeLe: '2026-12-12T10:00:00.000Z',
        tacheId: 't',
        fichierDisponible: true,
      }).success,
    ).toBe(true);
    expect(
      EntreeCatalogueSchema.safeParse({
        type: 'LISTE_AUTORISES',
        groupe: 'LISTES',
        libelle: 'Autorisés à composer',
        fonction: 'F-43',
        formats: ['pdf', 'xlsx'],
        languesPermises: ['fr', 'en'],
        definitivePermise: true,
        definitiveImposee: false,
        confidentiel: false,
        phase: 1,
        parametres: [{ nom: 'semestre', type: 'semestre', obligatoire: true, source: null, libelle: 'Semestre' }],
      }).success,
    ).toBe(true);
    expect(
      TacheSchema.safeParse({ id: 't', etat: 'ECHEC', pourcentage: 40, erreur: { code: 'X', message: 'm' } }).success,
    ).toBe(true);
    expect(TacheSchema.safeParse({ id: 't', etat: 'ECHOUEE', pourcentage: 0 }).success).toBe(false);
    expect(ListeEditionsRequeteSchema.parse({ auteur: 'moi' })).toEqual({ auteur: 'moi', limite: 10 });
    expect(ListeEditionsRequeteSchema.safeParse({ limite: '500' }).success).toBe(false);
    expect(ListeEditionsRequeteSchema.parse({ etudiant: '7d1f3c2a-1b2c-4d5e-8f90-123456789abc' }).limite).toBe(10);
    expect(ListeEditionsRequeteSchema.safeParse({ etudiant: 'x' }).success).toBe(false);
    expect(VerificationRequeteSchema.parse({ reference: ' fseg-lst-2026-0001 ' }).reference).toBe('FSEG-LST-2026-0001');
    expect(
      VerificationEditionSchema.safeParse({
        editionId: 'e',
        statut: 'PROVISOIRE',
        reference: 'FSEG-LST-2026-0001',
        type: 'LISTE_PAIEMENTS',
        libelle: 'Liste des paiements',
        parametres: {},
        editeLe: '2026-12-12T10:00:00.000Z',
        auteur: 'Test',
        empreinte: 'b'.repeat(64),
        versionEntete: 1,
      }).success,
    ).toBe(true);
  });

  it('documents de l’étudiant (F-42 ; RG-54, RG-55) : reçu d’un paiement, certificat, relevé d’un étudiant ou d’un niveau', () => {
    const u = '00000000-0000-4000-8000-000000000001';
    for (const t of ['RECU_PAIEMENT', 'CERTIFICAT_SCOLARITE', 'RELEVE_NOTES'])
      expect(TypeEditionDisponibleSchema.safeParse(t).success).toBe(true);
    expect(ParametresRecuPaiementSchema.safeParse({ paiement: u }).success).toBe(true);
    expect(ParametresRecuPaiementSchema.safeParse({ paiement: 'x' }).success).toBe(false);
    expect(ParametresCertificatScolariteSchema.safeParse({ inscription: u }).success).toBe(true);
    expect(ParametresCertificatScolariteSchema.safeParse({ inscription: u, autre: 1 }).success).toBe(false);
    expect(ParametresReleveNotesSchema.safeParse({ inscription: u }).success).toBe(true);
    expect(ParametresReleveNotesSchema.safeParse({ annee: u, niveau: 'L1', specialite: 'CCA' }).success).toBe(true);
    // Un étudiant ou un niveau, pas les deux ni aucun.
    const aucun = ParametresReleveNotesSchema.safeParse({ annee: u });
    expect(aucun.success).toBe(false);
    expect(aucun.error?.issues[0]).toMatchObject({ message: 'erreurs.editions.inscriptionOuNiveau', path: ['niveau'] });
    expect(ParametresReleveNotesSchema.safeParse({ inscription: u, niveau: 'L1' }).success).toBe(false);
    expect(EntreeCatalogueSchema.shape.groupe.safeParse('DOCUMENTS_ETUDIANT').success).toBe(true);
  });

  it('feuille de présence (décision du 18/12/2026) : session et épreuve obligatoires, salle facultative', () => {
    const u = '00000000-0000-4000-8000-000000000001';
    expect(TypeEditionDisponibleSchema.safeParse('FEUILLE_PRESENCE').success).toBe(true);
    expect(ParametresFeuillePresenceSchema.safeParse({ session: u, epreuve: u }).success).toBe(true);
    expect(ParametresPvFormationSchema.safeParse({ session: u, formation: u }).success).toBe(true);
    expect(ParametresPvFormationSchema.safeParse({ annee: u, session: u, formation: u }).success).toBe(true);
    expect(ParametresPvFormationSchema.safeParse({ session: u }).success).toBe(false);
    expect(ParametresPvFormationSchema.safeParse({ session: u, formation: u, semestre: 1 }).success).toBe(false);
    expect(TypeEditionDisponibleSchema.safeParse('PV_RECAPITULATIF').success).toBe(true);
    expect(ParametresFeuillePresenceSchema.safeParse({ session: u, epreuve: u, formation: u }).success).toBe(true);
    expect(ParametresFeuillePresenceSchema.safeParse({ session: u, epreuve: u, formation: 'L1' }).success).toBe(false);
    expect(ParametresFeuillePresenceSchema.parse({ session: u, epreuve: u, salle: ' Amphi 1 ' }).salle).toBe('Amphi 1');
    expect(ParametresFeuillePresenceSchema.safeParse({ epreuve: u }).success).toBe(false);
    expect(ParametresFeuillePresenceSchema.safeParse({ session: u, epreuve: u, salle: '' }).success).toBe(false);
    expect(ParametresFeuillePresenceSchema.safeParse({ session: u, epreuve: u, salle: 'x'.repeat(81) }).success).toBe(
      false,
    );
    expect(ParametresFeuillePresenceSchema.safeParse({ session: u, epreuve: u, autre: 1 }).success).toBe(false);
  });

  it('PV de synthèse (I3-05) : semestriel (formation et semestre), annuel et cycle (formation)', () => {
    const u = '00000000-0000-4000-8000-000000000001';
    for (const t of ['PV_SYNTHESE_SEMESTRIELLE', 'PV_SYNTHESE_GENERALE', 'PV_RECAPITULATIF_CYCLE'])
      expect(TypeEditionDisponibleSchema.safeParse(t).success).toBe(true);
    expect(ParametresPvSemestrielSchema.parse({ formation: u, semestre: '2' }).semestre).toBe(2);
    expect(ParametresPvSemestrielSchema.safeParse({ annee: u, formation: u, semestre: 1 }).success).toBe(true);
    expect(ParametresPvSemestrielSchema.safeParse({ formation: u }).success).toBe(false);
    expect(ParametresPvSemestrielSchema.safeParse({ formation: u, semestre: 3 }).success).toBe(false);
    expect(ParametresPvAnnuelSchema.safeParse({ formation: u }).success).toBe(true);
    expect(ParametresPvAnnuelSchema.safeParse({ annee: u, formation: u }).success).toBe(true);
    expect(ParametresPvAnnuelSchema.safeParse({ annee: u }).success).toBe(false);
    expect(ParametresPvAnnuelSchema.safeParse({ formation: u, semestre: 1 }).success).toBe(false);
    expect(MOTIFS_MANQUE_PV).toEqual(expect.arrayContaining(['SESSION_ABSENTE', 'SESSION_NON_DELIBEREE']));
  });
});

import { describe, expect, it } from 'vitest';
import {
  AffectationDemandeSchema,
  AffectationSignaleeSchema,
  ChangementStatutCompteSchema,
  CompteCreationSchema,
  CompteCreeSchema,
  CompteModificationSchema,
  ComptesRequeteSchema,
  CompteSchema,
  HabilitationsVueSchema,
  IdentifiantCompteSchema,
  MotDePasseProvisoireSchema,
  RefusAffectationSchema,
  SuppressionCompteSchema,
  SuppressionEffectueeSchema,
  ValidationAffectationSchema,
} from './comptes.js';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => i.message);

const MOTIF = 'Décision du chef de la cellule';

const affectation = {
  id: 'a1',
  profil: 'RE',
  libelle: 'Responsable des examens',
  libelleEn: 'Head of examinations',
  perimetre: null,
  valideDu: null,
  valideAu: null,
  derogation: MOTIF,
  actif: true,
  enAttenteValidation: true,
  derogationDoyen: true,
  motifValidation: null,
  valideLe: null,
  enVigueur: false,
};

const compte = {
  id: 'u1',
  identifiant: 'a.ngono',
  nom: 'NGONO',
  prenoms: 'Alice',
  courriel: null,
  telephone: '+237691224815',
  langue: 'fr',
  statut: 'ACTIF',
  bloqueJusqua: null,
  derniereConnexion: null,
  doitChangerMotDePasse: true,
  statutMotif: null,
  statutLe: null,
  creeLe: '2026-12-12T08:00:00.000Z',
  version: 1,
  affectations: [affectation],
  cumuls: [{ profils: ['GS', 'RE'], nature: 'SOUS_CONDITION', condition: 'Contrôle du journal' }],
  proprecompte: false,
  dernierAdministrateur: false,
};

describe('contrats des comptes (É-20)', () => {
  it('IdentifiantCompteSchema : 3 à 30 caractères, minuscules, chiffres et points', () => {
    expect(IdentifiantCompteSchema.parse(' jc.mbarga ')).toBe('jc.mbarga');
    expect(messages(IdentifiantCompteSchema.safeParse('JC Mbarga'))).toEqual(['erreurs.compte.identifiant']);
  });

  it('AffectationDemandeSchema : profil libre (habilitations.yaml), fin de validité après le début', () => {
    expect(
      AffectationDemandeSchema.parse({
        profil: 'NOUVEAU',
        valideDu: '2026-10-01',
        valideAu: '2027-09-30',
        motif: MOTIF,
      }),
    ).toMatchObject({ profil: 'NOUVEAU', motif: MOTIF });
    expect(
      messages(AffectationDemandeSchema.safeParse({ profil: 'GS', valideDu: '2027-01-01', valideAu: '2026-01-01' })),
    ).toEqual(['erreurs.compte.validite']);
  });

  it('AffectationDemandeSchema : profils choisis d’un profil composé, au moins un, motif facultatif', () => {
    expect(AffectationDemandeSchema.parse({ profil: 'AGENT_CISI', profils: [' GS ', 'OSE'] })).toEqual({
      profil: 'AGENT_CISI',
      profils: ['GS', 'OSE'],
    });
    expect(AffectationDemandeSchema.parse({ profil: 'AGENT_CISI' })).not.toHaveProperty('profils');
    expect(messages(AffectationDemandeSchema.safeParse({ profil: 'AGENT_CISI', profils: [] }))).toEqual([
      'erreurs.compte.choixVide',
    ]);
    expect(AffectationDemandeSchema.safeParse({ profil: 'AGENT_CISI', profils: [''] }).success).toBe(false);
    expect(AffectationDemandeSchema.safeParse({ profil: 'AGENT_CISI', profils: 'GS' }).success).toBe(false);
  });

  it('ValidationAffectationSchema : corps facultatif, motif du Doyen d’au moins 10 caractères s’il est donné', () => {
    expect(ValidationAffectationSchema.parse(undefined)).toEqual({});
    expect(ValidationAffectationSchema.parse({})).toEqual({});
    expect(ValidationAffectationSchema.parse({ motif: ` ${MOTIF} ` })).toEqual({ motif: MOTIF });
    expect(messages(ValidationAffectationSchema.safeParse({ motif: 'court' }))).toEqual(['erreurs.motif.tropCourt']);
  });

  it('RefusAffectationSchema : motif obligatoire', () => {
    expect(RefusAffectationSchema.parse({ motif: MOTIF })).toEqual({ motif: MOTIF });
    expect(RefusAffectationSchema.safeParse({}).success).toBe(false);
    expect(messages(RefusAffectationSchema.safeParse({ motif: 'court' }))).toEqual(['erreurs.motif.tropCourt']);
  });

  it('CompteCreationSchema : sans mot de passe ; téléphone normalisé, langue et profils par défaut', () => {
    expect(CompteCreationSchema.parse({ identifiant: 'a.ngono', nom: 'NGONO', telephone: '6 91 22 48 15' })).toEqual({
      identifiant: 'a.ngono',
      nom: 'NGONO',
      prenoms: '',
      telephone: '+237691224815',
      langue: 'fr',
      profils: [],
    });
    expect(
      messages(CompteCreationSchema.safeParse({ identifiant: 'a.ngono', nom: 'N', courriel: 'pas-une-adresse' })),
    ).toEqual(['erreurs.compte.courriel']);
  });

  it('CompteModificationSchema : version obligatoire, identifiant refusé', () => {
    expect(CompteModificationSchema.safeParse({ nom: 'MBARGA', courriel: null, version: 2 }).success).toBe(true);
    expect(CompteModificationSchema.safeParse({ identifiant: 'autre', version: 2 }).success).toBe(false);
  });

  it('ComptesRequeteSchema : statut parmi les quatre affichés, jours convertis', () => {
    expect(ComptesRequeteSchema.parse({ statut: 'BLOQUE', sansConnexionDepuis: '90' })).toEqual({
      statut: 'BLOQUE',
      sansConnexionDepuis: 90,
    });
    expect(ComptesRequeteSchema.safeParse({ statut: 'INCONNU' }).success).toBe(false);
  });

  it('ChangementStatutCompteSchema et SuppressionCompteSchema : motif obligatoire, identifiant ressaisi', () => {
    expect(ChangementStatutCompteSchema.safeParse({ motif: MOTIF }).success).toBe(true);
    expect(ChangementStatutCompteSchema.safeParse({}).success).toBe(false);
    expect(SuppressionCompteSchema.safeParse({ motif: MOTIF, confirmationIdentifiant: 'a.ngono' }).success).toBe(true);
    expect(SuppressionCompteSchema.safeParse({ motif: MOTIF, confirmationIdentifiant: '' }).success).toBe(false);
  });

  it('CompteSchema, CompteCreeSchema, MotDePasseProvisoireSchema, SuppressionEffectueeSchema', () => {
    expect(CompteSchema.safeParse(compte).success).toBe(true);
    expect(
      CompteSchema.safeParse({ ...compte, affectations: [{ ...affectation, motifValidation: MOTIF }] }).success,
    ).toBe(true);
    expect(
      CompteSchema.safeParse({ ...compte, affectations: [{ ...affectation, derogationDoyen: undefined }] }).success,
    ).toBe(false);
    expect(CompteSchema.safeParse({ ...compte, statut: 'BLOQUE' }).success).toBe(false);
    expect(CompteCreeSchema.safeParse({ compte, motDePasseProvisoire: 'Kp7m-x3Rt-9wQa' }).success).toBe(true);
    expect(MotDePasseProvisoireSchema.safeParse({ motDePasseProvisoire: 'court' }).success).toBe(false);
    expect(SuppressionEffectueeSchema.safeParse({ effacement: 'LOGIQUE' }).success).toBe(true);
    expect(SuppressionEffectueeSchema.safeParse({ effacement: 'AUTRE' }).success).toBe(false);
  });

  it('AffectationSignaleeSchema : affectation, titulaire et cumuls', () => {
    const a = {
      ...affectation,
      utilisateur: { id: 'u1', identifiant: 'a.ngono', nom: 'NGONO', prenoms: 'Alice' },
      cumuls: compte.cumuls,
    };
    expect(AffectationSignaleeSchema.safeParse(a).success).toBe(true);
    expect(AffectationSignaleeSchema.safeParse({ ...a, utilisateur: undefined }).success).toBe(false);
  });

  it('HabilitationsVueSchema : profils, profils composés et règles de cumul venus du fichier', () => {
    const vue = {
      modeSeparation: 'EQUIPE_REDUITE',
      profils: [
        {
          code: 'TEST',
          libelle: 'Profil de test',
          libelleEn: 'Test profile',
          aValider: false,
          droits: [{ fonction: 'F-53', libelle: 'Gérer les rôles', niveau: 'L' }],
        },
      ],
      profilsComposes: [{ code: 'AGENT_CISI', libelle: 'Agent', libelleEn: 'Agent', profils: ['GS', 'OSE'] }],
      incompatibilites: [['OSE', 'OSN']],
      cumulsAValider: [['OSE', 'OSN']],
      sousCondition: [{ profils: ['GS', 'RE'], condition: 'Contrôle du journal' }],
    };
    expect(HabilitationsVueSchema.safeParse(vue).success).toBe(true);
    expect(HabilitationsVueSchema.safeParse({ ...vue, cumulsAValider: undefined }).success).toBe(false);
    expect(HabilitationsVueSchema.safeParse({ ...vue, modeSeparation: 'AUTRE' }).success).toBe(false);
  });
});

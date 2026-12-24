import { describe, expect, it } from 'vitest';
import {
  ApercuRenduRequeteSchema,
  ApercuRequeteSchema,
  ApercuSchema,
  ElementsPiedSchema,
  EntetePublicSchema,
  EtablissementModificationSchema,
  EtablissementSaisieSchema,
  EtablissementVersionSchema,
  LogoDeposeSchema,
  SignataireSchema,
  TypeDocumentSchema,
} from './etablissement.js';

const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }) =>
  r.success ? [] : r.error!.issues.map((i) => i.message);

const LOGO = '0b0c8e2e-6f5a-4b8e-9d1c-2a3b4c5d6e7f.png';

const saisie = {
  nomUniversiteFr: "Université d'Ebolowa",
  nomUniversiteEn: 'The University of Ebolowa',
  nomFaculteFr: 'Faculté des sciences économiques et de gestion',
  nomFaculteEn: 'Faculty of Economics and Management',
  sigleUniversite: 'ueb',
  sigleFaculte: 'FSEG',
  lignesEnteteFr: ['RÉPUBLIQUE DU CAMEROUN'],
  lignesEnteteEn: ['REPUBLIC OF CAMEROON'],
  dateEffet: '2026-12-15',
};

const logos = { centre: `/api/v1/etablissement/logos/${LOGO}`, centreSecond: null, gauche: null, droit: null };

describe('contrats de l’établissement (É-21)', () => {
  it('EtablissementSaisieSchema : valeurs par défaut (disposition, pied, éléments automatiques), sigles en majuscules', () => {
    const e = EtablissementSaisieSchema.parse(saisie);
    expect(e).toMatchObject({
      langueSaisie: 'fr',
      sigleUniversite: 'UEB',
      disposition: 'TEXTE_LOGO_TEXTE',
      dispositionPied: 'DEUX_COLONNES',
      logoCentre: null,
      lignesPiedFr: [],
      mentionsPiedParType: {},
      signataires: {},
    });
    expect(e.elementsPied).toEqual({
      pagination: { actif: true, position: 'DROITE' },
      dateEdition: { actif: true, position: 'GAUCHE' },
      referenceCalcul: { actif: true, position: 'GAUCHE' },
      versionEntete: { actif: false, position: 'CENTRE' },
      empreinte: { actif: false, position: 'DROITE' },
    });
    expect(e.dateEffet).toBeInstanceOf(Date);
  });

  it('EtablissementSaisieSchema : 8 lignes de 60 caractères acceptées ; 9 lignes, lignes vides ou trop longues refusées', () => {
    const huit = Array.from({ length: 8 }, () => 'X'.repeat(60));
    expect(EtablissementSaisieSchema.safeParse({ ...saisie, lignesEnteteFr: huit, lignesEnteteEn: huit }).success).toBe(
      true,
    );
    const neuf = [...huit, 'X'];
    expect(
      messages(EtablissementSaisieSchema.safeParse({ ...saisie, lignesEnteteFr: neuf, lignesEnteteEn: neuf })),
    ).toContain('erreurs.etablissement.lignesEntete');
    expect(messages(EtablissementSaisieSchema.safeParse({ ...saisie, lignesEnteteFr: [' '] }))).toContain(
      'erreurs.etablissement.ligneVide',
    );
    expect(messages(EtablissementSaisieSchema.safeParse({ ...saisie, lignesEnteteFr: ['X'.repeat(81)] }))).toContain(
      'erreurs.etablissement.ligneLongue',
    );
    expect(messages(EtablissementSaisieSchema.safeParse({ ...saisie, sigleFaculte: 'F S E G' }))).toEqual([
      'erreurs.etablissement.sigle',
    ]);
  });

  it('EtablissementSaisieSchema : lignes françaises et anglaises appariées, pied de 3 lignes au plus', () => {
    expect(messages(EtablissementSaisieSchema.safeParse({ ...saisie, lignesEnteteEn: [] }))).toContain(
      'erreurs.etablissement.lignesEntete',
    );
    expect(messages(EtablissementSaisieSchema.safeParse({ ...saisie, lignesEnteteEn: ['A', 'B'] }))).toEqual([
      'erreurs.etablissement.lignesAppariees',
    ]);
    expect(messages(EtablissementSaisieSchema.safeParse({ ...saisie, lignesPiedFr: ['BP 755'] }))).toEqual([
      'erreurs.etablissement.lignesAppariees',
    ]);
    const quatre = ['A', 'B', 'C', 'D'];
    expect(
      messages(EtablissementSaisieSchema.safeParse({ ...saisie, lignesPiedFr: quatre, lignesPiedEn: quatre })),
    ).toContain('erreurs.etablissement.lignesPied');
  });

  it('EtablissementSaisieSchema : signataires et mentions par type de document, logos par nom de fichier déposé', () => {
    const e = EtablissementSaisieSchema.parse({
      ...saisie,
      logoCentre: LOGO,
      signataires: { RELEVE_NOTES: [{ qualite: 'Le Doyen', qualiteEn: 'The Dean' }] },
      mentionsPiedParType: { RELEVE_NOTES: { fr: 'Un seul exemplaire.', en: 'Only one copy.' } },
    });
    expect(e.signataires.RELEVE_NOTES).toEqual([{ qualite: 'Le Doyen', qualiteEn: 'The Dean', nom: null }]);
    expect(messages(EtablissementSaisieSchema.safeParse({ ...saisie, logoCentre: '../../.env' }))).toEqual([
      'erreurs.etablissement.logoInconnu',
    ]);
    expect(EtablissementSaisieSchema.safeParse({ ...saisie, signataires: { INCONNU: [] } }).success).toBe(false);
    expect(SignataireSchema.safeParse({ qualite: 'Le Doyen' }).success).toBe(false);
    expect(ElementsPiedSchema.safeParse({ pagination: { actif: true, position: 'HAUT' } }).success).toBe(false);
  });

  it('EtablissementModificationSchema : contenu complet et version lue', () => {
    expect(EtablissementModificationSchema.safeParse({ ...saisie, version: 3 }).success).toBe(true);
    expect(EtablissementModificationSchema.safeParse(saisie).success).toBe(false);
  });

  it('EtablissementVersionSchema : version avec circuit et auteurs', () => {
    const v = {
      ...EtablissementSaisieSchema.parse(saisie),
      id: 'e1',
      numero: 2,
      version: 1,
      statut: 'VALIDEE',
      enVigueur: true,
      dateEffet: '2026-12-15T00:00:00.000Z',
      creePar: 'Test GS',
      creeLe: '2026-12-12T08:00:00.000Z',
      soumiseLe: null,
      validePar: 'Test RF',
      valideLe: '2026-12-12T09:00:00.000Z',
      renvoi: null,
    };
    expect(EtablissementVersionSchema.safeParse(v).success).toBe(true);
    const renvoi = {
      demandeId: '8f0f5d0e-2b7a-4c1e-9a55-3c2f1d4e5b6a',
      numero: 'DC-2026-0001',
      motif: 'Ligne d’en-tête erronée',
      par: 'Test RF',
      le: '2026-12-12T08:30:00.000Z',
    };
    expect(EtablissementVersionSchema.safeParse({ ...v, statut: 'BROUILLON', renvoi }).success).toBe(true);
    expect(EtablissementVersionSchema.safeParse({ ...v, renvoi: { motif: 'x' } }).success).toBe(false);
    expect(EtablissementVersionSchema.safeParse({ ...v, statut: 'EN_VIGUEUR' }).success).toBe(false);
  });

  it('EntetePublicSchema et LogoDeposeSchema', () => {
    const entete = {
      nomUniversiteFr: 'U',
      nomUniversiteEn: 'U',
      nomFaculteFr: 'F',
      nomFaculteEn: 'F',
      sigleUniversite: 'UEB',
      sigleFaculte: 'FSEG',
      lignesEnteteFr: ['A'],
      lignesEnteteEn: ['A'],
      disposition: 'TEXTE_LOGO_TEXTE',
      logos,
    };
    expect(EntetePublicSchema.safeParse(entete).success).toBe(true);
    expect(EntetePublicSchema.safeParse({ ...entete, logos: undefined }).success).toBe(false);
    expect(LogoDeposeSchema.safeParse({ fichier: LOGO, url: logos.centre, largeur: 300, hauteur: 300 }).success).toBe(
      true,
    );
    expect(LogoDeposeSchema.safeParse({ fichier: 'logo.gif', url: '', largeur: 1, hauteur: 1 }).success).toBe(false);
  });

  it('ApercuRenduRequeteSchema : image PNG par défaut, ou PDF', () => {
    expect(ApercuRenduRequeteSchema.parse({})).toEqual({ format: 'png' });
    expect(ApercuRenduRequeteSchema.parse({ format: 'pdf' }).format).toBe('pdf');
    expect(ApercuRenduRequeteSchema.safeParse({ format: 'docx' }).success).toBe(false);
  });

  it('ApercuRequeteSchema et ApercuSchema : type de document de l’énumération du modèle', () => {
    expect(TypeDocumentSchema.options).toContain('PV_SYNTHESE_GENERALE');
    expect(ApercuRequeteSchema.safeParse({ typeDocument: 'RELEVE_NOTES', contenu: saisie }).success).toBe(true);
    expect(ApercuRequeteSchema.safeParse({ typeDocument: 'ATTESTATION_INCONNUE', contenu: saisie }).success).toBe(
      false,
    );
    const apercu = {
      typeDocument: 'RELEVE_NOTES',
      entete: { disposition: 'TEXTE_LOGO_TEXTE', lignesFr: ['A'], lignesEn: ['A'], coordonnees: null, logos },
      signataires: [{ qualite: 'Le Doyen', qualiteEn: 'The Dean', nom: null }],
      pied: {
        disposition: 'CENTREE',
        lignesFr: [],
        lignesEn: [],
        mention: { fr: 'Un seul exemplaire.', en: 'Only one copy.' },
        elements: [{ element: 'pagination', position: 'DROITE' }],
      },
    };
    expect(ApercuSchema.safeParse(apercu).success).toBe(true);
    expect(
      ApercuSchema.safeParse({ ...apercu, pied: { ...apercu.pied, elements: [{ element: 'heure' }] } }).success,
    ).toBe(false);
  });
});

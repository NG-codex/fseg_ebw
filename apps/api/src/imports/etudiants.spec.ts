import { champsManquants, proposerCorrespondance } from './correspondance.js';
import { ALTERNATIVES_NOMS, CHAMPS_ETUDIANTS, cleFormation, lireStatut, separerNomsPrenoms } from './etudiants.js';
import { lireDate, lireMontant } from './lecture-fichier.js';

describe('import ETUDIANTS : reconnaissance des colonnes (É-05)', () => {
  it('modèle d’inscription v1.3 (RG-08) : une colonne DATE se rattache au reçu qui la précède', () => {
    const entetes = [
      'N°',
      'MATRICULE',
      'NOM(S) ET PRÉNOM(S)',
      'DATE DE NAISSANCE',
      'LIEU DE NAISSANCE',
      'SEXE',
      'NATIONALITÉ',
      'NIVEAU',
      'SPÉCIALITÉ',
      'D.U',
      'Reçu DU',
      'DATE',
      'PRÉINSC. / F. MÉD.',
      'Reçu PI / FM',
      'DATE',
      'MORATOIRE',
      'AUTORISÉ',
    ];
    const c = proposerCorrespondance(entetes, CHAMPS_ETUDIANTS);
    expect(c).toEqual({
      1: 'matricule',
      2: 'nomsPrenoms',
      3: 'dateNaissance',
      4: 'lieuNaissance',
      5: 'sexe',
      6: 'nationalite',
      7: 'niveau',
      8: 'specialite',
      9: 'du1',
      10: 'recuDu1',
      11: 'dateDu1',
      12: 'frais',
      13: 'recuFrais',
      14: 'dateFrais',
      15: 'moratoire',
    });
    expect(champsManquants(c, CHAMPS_ETUDIANTS, ALTERNATIVES_NOMS)).toEqual([]);
  });

  it('modèle du registre de préinscription (É-05) : D.U1 / D.U2 avec leurs DATE', () => {
    const entetes = [
      'MATRICULE',
      'NOM(S) ET PRÉNOM(S)',
      'D.U1',
      'REÇU DU1',
      'DATE',
      'D.U2',
      'REÇU DU2',
      'DATE',
      'TOTAL D.U',
    ];
    const c = proposerCorrespondance(entetes, CHAMPS_ETUDIANTS);
    expect(c).toMatchObject({
      2: 'du1',
      3: 'recuDu1',
      4: 'dateDu1',
      5: 'du2',
      6: 'recuDu2',
      7: 'dateDu2',
      8: 'totalDu',
    });
  });

  it('champs obligatoires manquants signalés (noms : colonne unique ou deux colonnes)', () => {
    const c = proposerCorrespondance(['MATRICULE', 'NOMS', 'PRÉNOMS'], CHAMPS_ETUDIANTS);
    const manquants = champsManquants(c, CHAMPS_ETUDIANTS, ALTERNATIVES_NOMS);
    expect(manquants).toEqual(expect.arrayContaining(['dateNaissance', 'sexe', 'niveau', 'specialite']));
    expect(manquants).not.toContain('nomsPrenoms | noms+prenoms');
  });
});

describe('import ETUDIANTS : lecture des valeurs', () => {
  it('RG-19 statut : graphies françaises et anglaises ; vide = null ; valeur inconnue = undefined', () => {
    expect(lireStatut('Nouvelle')).toBe('NOUVEAU');
    expect(lireStatut('redoublante')).toBe('REDOUBLANT');
    expect(lireStatut('Passage conditionnel')).toBe('PASSAGE_CONDITIONNEL');
    expect(lireStatut('PASSAGE_CONDITIONNEL')).toBe('PASSAGE_CONDITIONNEL');
    expect(lireStatut('Repeating')).toBe('REDOUBLANT');
    expect(lireStatut('  ')).toBeNull();
    expect(lireStatut('ancien')).toBeUndefined();
  });

  it('noms en capitales, prénoms en minuscules (R2)', () => {
    expect(separerNomsPrenoms('ESSOMBA NGONO Claire Marie')).toEqual({
      noms: 'ESSOMBA NGONO',
      prenoms: 'Claire Marie',
    });
    expect(separerNomsPrenoms('MBALLA Jean-Pierre')).toEqual({ noms: 'MBALLA', prenoms: 'Jean-Pierre' });
    expect(separerNomsPrenoms('ZOA ÉTIENNE')).toEqual({ noms: 'ZOA ÉTIENNE', prenoms: '' });
  });

  it('dates : JJ/MM/AAAA, date Excel, numéro de série ; date impossible refusée', () => {
    expect(lireDate('05/03/2005')?.toISOString().slice(0, 10)).toBe('2005-03-05');
    expect(
      lireDate(new Date(Date.UTC(2005, 2, 5)))
        ?.toISOString()
        .slice(0, 10),
    ).toBe('2005-03-05');
    expect(lireDate(38416)?.toISOString().slice(0, 10)).toBe('2005-03-05');
    expect(lireDate('31/02/2005')).toBeUndefined();
    expect(lireDate('')).toBeNull();
  });

  it('montants en FCFA entiers : « 25 000 », « 25.000 FCFA », 25000 ; décimal refusé', () => {
    expect(lireMontant('25 000')).toBe(25000);
    expect(lireMontant('25.000 FCFA')).toBe(25000);
    expect(lireMontant(25000)).toBe(25000);
    expect(lireMontant(25000.5)).toBeUndefined();
    expect(lireMontant('vingt mille')).toBeUndefined();
  });

  it('formation : niveau « Licence 1 » ou « L1 », spécialité ou filière du tronc commun', () => {
    expect(cleFormation('Licence 1', 'SEG')).toBe(cleFormation('L1', 'seg'));
  });
});

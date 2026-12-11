import { Prisma } from '../generated/prisma/client.js';
import { CHAMPS_SECRETS, CHAMPS_SENSIBLES, MASQUE, masquer } from './journalisation.js';

describe('journaux techniques : masquage (partie 96, P9 ; décision du 11/12/2026)', () => {
  const corps = {
    identifiant: 'gs.dev',
    motDePasse: 'Secret-2026',
    copies: [{ numeroAnonymat: '0042', matricule: '26EM0001A', note: '12.5' }],
    etudiant: { noms: 'ABENA', dateNaissance: '2005-01-01', ville: 'Ebolowa' },
  };

  it('mode complet (développement) : tout en clair sauf les secrets', () => {
    const m = masquer(corps, 'complet') as typeof corps;
    expect(m.motDePasse).toBe(MASQUE);
    expect(m.copies[0]).toEqual({ numeroAnonymat: '0042', matricule: '26EM0001A', note: '12.5' });
    expect(m.etudiant.noms).toBe('ABENA');
  });

  it('mode masque (production) : secrets, notes, noms et matricules masqués à toute profondeur', () => {
    const m = masquer(corps, 'masque') as typeof corps;
    expect(m.motDePasse).toBe(MASQUE);
    expect(m.copies[0]).toEqual({ numeroAnonymat: '0042', matricule: MASQUE, note: MASQUE });
    expect(m.etudiant).toEqual({ noms: MASQUE, dateNaissance: MASQUE, ville: 'Ebolowa' });
    expect(m.identifiant).toBe('gs.dev');
  });

  it('ne modifie pas l’objet d’origine', () => {
    masquer(corps, 'masque');
    expect(corps.motDePasse).toBe('Secret-2026');
  });

  // Garde-fou : un champ d'identité ou de note ajouté au modèle sans être ajouté à la liste fait échouer ce test.
  it('couvre tous les champs d’identité et de notes du modèle de données', () => {
    const techniques = new Set([
      'id',
      'version',
      'creeLe',
      'modifieLe',
      'origine',
      'confirmeParImport',
      'bloque',
      'secoursValideLe',
    ]);
    const identite = (champs: Record<string, string>, autres: string[] = []) =>
      Object.keys(champs).filter((c) => !techniques.has(c) && !autres.includes(c) && !c.endsWith('Id'));
    const attendus = [
      ...identite(Prisma.EtudiantScalarFieldEnum),
      ...['noms', 'prenoms', 'dateNaissance', 'lieuNaissance', 'telephone', 'email', 'diplomeAcces'],
      ...['presenceParticipation', 'controleContinu', 'total'], // NoteTd
      'note', // NoteExamen
      'matriculeSaisi', // Copie
      ...['noteTd', 'noteExamen', 'noteCalculee', 'noteDeliberee'], // Resultat
      'noteAttribuee', // DecisionJury
      'nouvelleNote', // Requete
      ...['ancienneValeur', 'nouvelleValeur'], // CorrectionIdentite
      ...['nom', 'prenoms', 'courriel', 'telephone'], // Utilisateur
      ...['nom', 'prenoms', 'courriel', 'telephone', 'contact'], // Enseignant (É-19)
    ];
    const manquants = attendus.filter((c) => !CHAMPS_SENSIBLES.has(c));
    expect(manquants).toEqual([]);
  });

  it('les mots de passe sont des secrets, jamais simplement « sensibles »', () => {
    for (const c of ['motDePasse', 'nouveauMotDePasse', 'motDePasseHash', 'secretTotp'])
      expect(CHAMPS_SECRETS.has(c)).toBe(true);
  });
});

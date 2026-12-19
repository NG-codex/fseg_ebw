import { TextInput } from '@mantine/core';
import { useForm } from '@mantine/form';
import { QueryClient } from '@tanstack/react-query';
import { fireEvent, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { renderWithProviders } from '../test/render';
import { FenetreFormulaire } from './FenetreFormulaire';
import { ModalFrame } from './ModalFrame';
import { champDuFormulaire, type CorrespondanceChamps } from './useErreurChamp';

type HarnaisProps = {
  error?: unknown;
  onClose?: () => void;
  onReload?: () => void;
  champs?: CorrespondanceChamps;
};

function Harnais({ error, onClose = () => {}, onReload, champs }: HarnaisProps) {
  const form = useForm({ mode: 'controlled', initialValues: { code: '', bornes: { seuil: '' } } });
  return (
    <FenetreFormulaire
      opened
      onClose={onClose}
      title="Nouvelle UE"
      onSubmit={() => {}}
      error={error}
      onReload={onReload}
      form={form}
      champs={champs}
    >
      <TextInput label="Code" {...form.getInputProps('code')} />
      <TextInput label="Seuil" {...form.getInputProps('bornes.seuil')} />
    </FenetreFormulaire>
  );
}

const doublon = new ApiError(409, {
  code: 'DOUBLON',
  message: 'Ce code est déjà utilisé.',
  champ: 'code',
  categorie: 'conflit',
  reessayable: false,
});

describe('champDuFormulaire', () => {
  const valeurs = { code: '', bornes: { seuil: '' }, profils: [{ valideDu: '' }] };
  const erreur = (champ: string) => new ApiError(400, { code: 'VALIDATION', message: 'm', champ });

  it('finds the field named by the server, nested or in a list', () => {
    expect(champDuFormulaire(erreur('code'), valeurs)).toBe('code');
    expect(champDuFormulaire(erreur('profils.0.valideDu'), valeurs)).toBe('profils.0.valideDu');
  });

  it('drops a leading part unknown to the form, or follows the given table', () => {
    expect(champDuFormulaire(erreur('parametres.code'), valeurs)).toBe('code');
    expect(champDuFormulaire(erreur('seuilAdmission'), valeurs, { seuilAdmission: 'bornes.seuil' })).toBe(
      'bornes.seuil',
    );
    expect(champDuFormulaire(erreur('seuil'), valeurs, (c) => (c === 'seuil' ? 'bornes.seuil' : null))).toBe(
      'bornes.seuil',
    );
  });

  it('returns null for a field absent from the form or an error without field', () => {
    expect(champDuFormulaire(erreur('inconnu'), valeurs)).toBeNull();
    expect(champDuFormulaire(new ApiError(409, { code: 'DOUBLON', message: 'm' }), valeurs)).toBeNull();
    expect(champDuFormulaire(new Error('x'), valeurs)).toBeNull();
  });
});

describe('FenetreFormulaire: server errors', () => {
  it('puts the message under the field it names; the banner only asks to correct it', async () => {
    renderWithProviders(<Harnais error={doublon} />);
    expect(await screen.findByText('Ce code est déjà utilisé.')).toBeInTheDocument();
    expect(screen.getByLabelText('Code')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('Corrigez le champ signalé ci-dessous.');
    expect(screen.getAllByText('Ce code est déjà utilisé.')).toHaveLength(1);
  });

  it('follows the table of field names', async () => {
    const erreur = new ApiError(400, { code: 'VALIDATION', message: 'Seuil trop haut.', champ: 'seuilAdmission' });
    renderWithProviders(<Harnais error={erreur} champs={{ seuilAdmission: 'bornes.seuil' }} />);
    expect(await screen.findByText('Seuil trop haut.')).toBeInTheDocument();
    expect(screen.getByLabelText('Seuil')).toHaveAttribute('aria-invalid', 'true');
  });

  it('keeps the message in the banner when the field is not on the form', async () => {
    const erreur = new ApiError(409, { code: 'DOUBLON', message: 'Ce libellé existe déjà.', champ: 'libelle' });
    renderWithProviders(<Harnais error={erreur} />);
    expect(await screen.findByRole('alert')).toHaveTextContent('Ce libellé existe déjà.');
  });

  it('a version conflict offers "Reload": by default it refreshes the data and closes the modal', async () => {
    const invalider = vi.spyOn(QueryClient.prototype, 'invalidateQueries');
    const onClose = vi.fn();
    const perimee = new ApiError(409, { code: 'VERSION_PERIMEE', message: 'Modifiée par un autre utilisateur.' });
    renderWithProviders(<Harnais error={perimee} onClose={onClose} />);
    expect(await screen.findByText('Modifiée par un autre utilisateur.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Recharger' }));
    expect(invalider).toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });

  it('a version conflict calls the reload of the screen when it is given', async () => {
    const onReload = vi.fn();
    const perimee = new ApiError(409, { code: 'VERSION_PERIMEE', message: 'Modifiée par un autre utilisateur.' });
    renderWithProviders(<Harnais error={perimee} onReload={onReload} />);
    fireEvent.click(await screen.findByRole('button', { name: 'Recharger' }));
    expect(onReload).toHaveBeenCalled();
  });

  it('a refused access shows the access box with the server message', async () => {
    const refus = new ApiError(403, {
      code: 'DROIT_INSUFFISANT',
      message: 'Action réservée.',
      categorie: 'autorisation',
    });
    renderWithProviders(<Harnais error={refus} />);
    expect(await screen.findByText('Accès refusé')).toBeInTheDocument();
    expect(screen.getByText('Action réservée.')).toBeInTheDocument();
  });
});

describe('ModalFrame: Escape', () => {
  const CONTENU = 'Contenu';
  const fenetre = (onClose: () => void, closeOnEscape?: boolean) => (
    <ModalFrame opened onClose={onClose} title="Mot de passe provisoire" closeOnEscape={closeOnEscape}>
      <p>{CONTENU}</p>
    </ModalFrame>
  );

  it('closes the modal by default', async () => {
    const onClose = vi.fn();
    renderWithProviders(fenetre(onClose));
    fireEvent.keyDown(await screen.findByText('Contenu'), { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('does not close a modal that must not be closed by mistake', async () => {
    const onClose = vi.fn();
    renderWithProviders(fenetre(onClose, false));
    fireEvent.keyDown(await screen.findByText('Contenu'), { key: 'Escape' });
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Fermer' }));
    expect(onClose).toHaveBeenCalled();
  });
});

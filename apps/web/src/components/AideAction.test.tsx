import { Button, Group } from '@mantine/core';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import i18n from '../i18n';
import { renderWithProviders } from '../test/render';
import { AideAction } from './AideAction';
import { AvecAide } from './AvecAide';
import { ModalFrame } from './ModalFrame';

// Texts injected for the test (the real ones are written under aide.<screen>.<action>).
const TEXTES = {
  valider: {
    quoi: 'Valide le programme de l’étudiant.',
    avant: 'Toutes les lignes doivent être vérifiées.',
    ensuite: 'Le programme sert aux anonymats.',
  },
  muette: { avant: 'Sans quoi, pas de bulle.' },
};

const VALIDER = 'Valider';
const CONTENU = 'Contenu';

// Each test file has its own i18next instance: nothing to remove afterwards.
beforeAll(() => {
  i18n.addResourceBundle('fr', 'translation', { testAide: TEXTES }, true, true);
});

describe('AideAction', () => {
  it('opens a bubble with what the action does and the parts present in the catalogue only', async () => {
    renderWithProviders(
      <Group>
        <Button>{VALIDER}</Button>
        <AideAction cle="testAide.valider" libelle="Valider" />
      </Group>,
    );
    const aide = screen.getByRole('button', { name: 'Aide : Valider' });
    expect(aide).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(aide);
    expect(aide).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByText('Avant de commencer')).toBeInTheDocument();
    expect(screen.getByText('Et ensuite')).toBeInTheDocument();
    expect(screen.queryByText('Ce qui se passe')).not.toBeInTheDocument();
    expect(screen.queryByText("Qui d'autre intervient")).not.toBeInTheDocument();
    // Announced to screen readers, the focus staying on the "?".
    expect(screen.getByRole('status')).toHaveTextContent('Valide le programme de l’étudiant.');
  });

  it('opens with the keyboard and closes with Escape', async () => {
    const user = userEvent.setup();
    renderWithProviders(<AideAction cle="testAide.valider" libelle="Valider" />);
    const aide = screen.getByRole('button', { name: 'Aide : Valider' });
    aide.focus();
    await user.keyboard('{Enter}');
    expect(aide).toHaveAttribute('aria-expanded', 'true');
    await user.keyboard('{Escape}');
    expect(aide).toHaveAttribute('aria-expanded', 'false');
    expect(aide).toHaveFocus();
    await user.keyboard(' ');
    expect(aide).toHaveAttribute('aria-expanded', 'true');
  });

  it('Escape closes the bubble, not the modal around it', async () => {
    const onClose = vi.fn();
    renderWithProviders(
      <ModalFrame
        opened
        onClose={onClose}
        title="Valider le programme"
        footer={<AideAction cle="testAide.valider" libelle="Valider" />}
      >
        <p>{CONTENU}</p>
      </ModalFrame>,
    );
    const aide = await screen.findByRole('button', { name: 'Aide : Valider' });
    fireEvent.click(aide);
    await act(async () => {
      fireEvent.keyDown(aide, { key: 'Escape' });
    });
    await waitFor(() => expect(aide).toHaveAttribute('aria-expanded', 'false'));
    expect(onClose).not.toHaveBeenCalled();
  });

  it('AvecAide keeps the button and its "?" together', () => {
    renderWithProviders(
      <AvecAide cle="testAide.valider" libelle="Valider">
        <Button>{VALIDER}</Button>
      </AvecAide>,
    );
    const bouton = screen.getByRole('button', { name: 'Valider' });
    expect(bouton.parentElement).toContainElement(screen.getByRole('button', { name: 'Aide : Valider' }));
  });

  it('shows nothing without the text of what the action does', () => {
    renderWithProviders(<AideAction cle="testAide.muette" libelle="Muette" />);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

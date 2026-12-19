import type { ColumnDef } from '@tanstack/react-table';
import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../api/client';
import { renderWithProviders } from '../test/render';
import { DefilementTableau } from './DefilementTableau';
import { TableauListe } from './TableauListe';

type Ligne = { id: string; nom: string };
const colonnes: ColumnDef<Ligne, unknown>[] = [
  { id: 'nom', header: 'Nom', accessorKey: 'nom' },
  { id: 'id', header: 'Code', accessorKey: 'id' },
];

describe('TableauListe', () => {
  it('shows grey rows under the real headers on the first load', () => {
    renderWithProviders(<TableauListe ariaLabel="Liste" columns={colonnes} data={[]} getRowId={(l) => l.id} loading />);
    const liste = screen.getByRole('region', { name: 'Liste' });
    expect(liste).toHaveAttribute('aria-busy', 'true');
    expect(within(liste).getByRole('status')).toHaveTextContent('Chargement…');
    expect(liste.querySelector('thead')).toHaveTextContent('NomCode');
    expect(liste.querySelectorAll('tbody tr')).toHaveLength(8);
  });

  it('keeps the previous rows, dimmed, while the next ones load', () => {
    renderWithProviders(
      <TableauListe
        ariaLabel="Liste"
        columns={colonnes}
        data={[{ id: 'e1', nom: 'MBARGA' }]}
        getRowId={(l) => l.id}
        refreshing
      />,
    );
    const liste = screen.getByRole('region', { name: 'Liste' });
    expect(liste).toHaveAttribute('aria-busy', 'true');
    expect(screen.getByText('MBARGA')).toBeInTheDocument();
    expect(liste.querySelector('tbody')?.className).toMatch(/refreshing/);
  });
});

describe('TableauListe: load failure', () => {
  const panne = () =>
    new ApiError(0, {
      code: 'RESEAU',
      message: 'Le serveur ne répond pas.',
      categorie: 'technique',
      reessayable: true,
    });

  it('shows the error and "Try again" in place of the empty list, never both', () => {
    const onRetry = vi.fn();
    renderWithProviders(
      <TableauListe
        ariaLabel="Liste"
        columns={colonnes}
        data={[]}
        getRowId={(l) => l.id}
        error={panne()}
        onRetry={onRetry}
        empty={{ title: 'Aucun étudiant' }}
      />,
    );
    expect(screen.getByText('Le serveur ne répond pas.')).toBeInTheDocument();
    expect(screen.queryByText('Aucun étudiant')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('keeps the rows of a failed reload, under a banner saying they may be out of date', () => {
    renderWithProviders(
      <TableauListe
        ariaLabel="Liste"
        columns={colonnes}
        data={[{ id: 'e1', nom: 'MBARGA' }]}
        getRowId={(l) => l.id}
        error={panne()}
        onRetry={() => {}}
      />,
    );
    expect(screen.getByText('MBARGA')).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Les lignes affichées ne sont peut-être plus à jour.');
    expect(screen.getByRole('alert')).toHaveTextContent('Le serveur ne répond pas.');
  });
});

describe('DefilementTableau', () => {
  it('stays a plain container while the table fits', () => {
    renderWithProviders(
      <DefilementTableau>
        <table aria-label="Notes" />
      </DefilementTableau>,
    );
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });

  it('scrolls sideways, reachable with the keyboard, when the table is wider than its card', () => {
    vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(600);
    vi.spyOn(Element.prototype, 'scrollWidth', 'get').mockReturnValue(900);
    renderWithProviders(
      <DefilementTableau>
        <table aria-label="Notes" />
      </DefilementTableau>,
    );
    const zone = screen.getByRole('region', { name: 'Tableau défilant horizontalement' });
    expect(zone).toHaveAttribute('tabindex', '0');
    expect(zone.className).toMatch(/deborde/);
  });
});

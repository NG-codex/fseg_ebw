import type { ColumnDef } from '@tanstack/react-table';
import { screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithProviders } from '../test/render';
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

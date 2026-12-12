import { act, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../test/render';
import { GrilleSaisie, type GridColumn } from './GrilleSaisie';
import { validateNote } from './noteValidation';

type Copie = { id: string; anonymat: string; note: string | null };
const rows: Copie[] = [
  { id: 'c1', anonymat: 'AN-0001', note: '14.5' },
  { id: 'c2', anonymat: 'AN-0002', note: null },
  { id: 'c3', anonymat: 'AN-0003', note: '9' },
];
const columns: GridColumn<Copie>[] = [
  { id: 'anonymat', header: 'N°', render: (r) => r.anonymat },
  {
    id: 'note',
    header: 'Note',
    editor: { type: 'decimal' },
    value: (r) => r.note ?? '',
    validate: (v) => validateNote(v),
    ariaLabel: (r) => `note-${r.anonymat}`,
  },
];

function renderGrid(onSave = vi.fn(() => Promise.resolve())) {
  renderWithProviders(
    <GrilleSaisie
      rows={rows}
      getRowId={(r) => r.id}
      getRowLabel={(r) => r.anonymat}
      columns={columns}
      onSave={onSave}
    />,
  );
  return onSave;
}

describe('GrilleSaisie', () => {
  beforeEach(() => vi.useFakeTimers({ shouldAdvanceTime: true }));
  afterEach(() => vi.useRealTimers());

  it('saves the changed rows 800 ms after the last keystroke and shows the time', async () => {
    const onSave = renderGrid();
    fireEvent.change(screen.getByLabelText('note-AN-0002'), { target: { value: '12,25' } });
    await act(() => vi.advanceTimersByTimeAsync(700));
    expect(onSave).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(200));
    expect(onSave).toHaveBeenCalledWith([{ rowId: 'c2', values: { note: '12,25' } }]);
    expect(await screen.findByText(/Enregistré à \d\d:\d\d/)).toBeInTheDocument();
  });

  it('outlines an invalid mark, explains it under the grid and does not save it', async () => {
    const onSave = renderGrid();
    const input = screen.getByLabelText('note-AN-0003');
    fireEvent.change(input, { target: { value: '21' } });
    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('alert')).toHaveTextContent('AN-0003');
    await act(() => vi.advanceTimersByTimeAsync(1000));
    expect(onSave).not.toHaveBeenCalled();
  });

  it('moves to the same column of the next row with Enter', () => {
    renderGrid();
    const first = screen.getByLabelText('note-AN-0001');
    first.focus();
    fireEvent.keyDown(first, { key: 'Enter' });
    expect(screen.getByLabelText('note-AN-0002')).toHaveFocus();
    fireEvent.keyDown(screen.getByLabelText('note-AN-0002'), { key: 'Enter', shiftKey: true });
    expect(first).toHaveFocus();
  });

  it('offers to retry when saving fails, keeping the input', async () => {
    const onSave = vi.fn().mockRejectedValueOnce(new Error('réseau')).mockResolvedValueOnce(undefined);
    renderGrid(onSave);
    fireEvent.change(screen.getByLabelText('note-AN-0001'), { target: { value: '15' } });
    await act(() => vi.advanceTimersByTimeAsync(900));
    const retry = await screen.findByRole('button', { name: 'Erreur — réessayer' });
    expect(screen.getByLabelText('note-AN-0001')).toHaveValue('15');
    await act(async () => fireEvent.click(retry));
    expect(onSave).toHaveBeenCalledTimes(2);
  });
});

import { fireEvent, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '../test/render';
import { ChampDate } from './ChampDate';

type Props = Partial<Parameters<typeof ChampDate>[0]> & { initiale?: string; onChange?: (v: string) => void };

/** Field kept as an ISO string by its form, as on the screens. */
function Champ({ initiale = '', onChange, ...props }: Props) {
  const [valeur, setValeur] = useState(initiale);
  return (
    <ChampDate
      label="Date du paiement"
      {...props}
      value={valeur}
      onChange={(v) => {
        setValeur(v);
        onChange?.(v);
      }}
    />
  );
}

const saisir = (texte: string) =>
  fireEvent.change(screen.getByLabelText('Date du paiement'), { target: { value: texte } });

describe('ChampDate', () => {
  it('takes a date typed as DD/MM/YYYY and gives it as an ISO date; the hint shows the format', () => {
    const onChange = vi.fn();
    renderWithProviders(<Champ onChange={onChange} />);
    expect(screen.getByLabelText('Date du paiement')).toHaveAttribute('placeholder', 'JJ/MM/AAAA');
    saisir('15/12/2026');
    expect(onChange).toHaveBeenLastCalledWith('2026-12-15');
  });

  it('shows an ISO value as DD/MM/YYYY', () => {
    renderWithProviders(<Champ initiale="2026-10-05" />);
    expect(screen.getByLabelText('Date du paiement')).toHaveValue('05/10/2026');
  });

  it('refuses a date outside the bounds given as ISO dates', () => {
    const onChange = vi.fn();
    renderWithProviders(<Champ onChange={onChange} minDate="2026-10-01" maxDate="2026-12-31" />);
    saisir('15/01/2027');
    saisir('15/09/2026');
    expect(onChange).not.toHaveBeenCalled();
    saisir('15/11/2026');
    expect(onChange).toHaveBeenLastCalledWith('2026-11-15');
  });

  it('can be emptied when clearable (value "")', () => {
    const onChange = vi.fn();
    renderWithProviders(<Champ initiale="2026-10-05" clearable onChange={onChange} />);
    saisir('');
    expect(onChange).toHaveBeenLastCalledWith('');
  });

  it('shows the error under the field, and can be disabled or read-only', () => {
    const { unmount } = renderWithProviders(<Champ error="La date est obligatoire." disabled />);
    expect(screen.getByText('La date est obligatoire.')).toBeInTheDocument();
    expect(screen.getByLabelText('Date du paiement')).toBeDisabled();
    unmount();
    renderWithProviders(<Champ initiale="2026-10-05" readOnly />);
    expect(screen.getByLabelText('Date du paiement')).toHaveAttribute('readonly');
  });
});

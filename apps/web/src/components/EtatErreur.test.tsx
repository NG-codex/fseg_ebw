import { MantineProvider } from '@mantine/core';
import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError, categoryFromStatus, errorCategory, isNetworkError, isRetryable } from '../api/client';
import { cssVariablesResolver, theme } from '../theme';
import { ErreurAcces } from './ErreurAcces';
import { EtatErreur } from './EtatErreur';
import { presentationErreur } from './presentationErreur';

const rendre = (element: ReactElement) =>
  render(
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver}>
      {element}
    </MantineProvider>,
  );

const reseau = () =>
  new ApiError(0, { code: 'RESEAU', message: 'Le serveur ne répond pas.', categorie: 'technique', reessayable: true });

describe('API client: category and retry of an error', () => {
  it('keeps the category and the retry flag sent by the API', () => {
    const e = new ApiError(409, { code: 'CONFLIT_CONCURRENT', message: 'm', categorie: 'conflit', reessayable: true });
    expect(errorCategory(e)).toBe('conflit');
    expect(isRetryable(e)).toBe(true);
  });

  it('derives them from the status for an answer without them', () => {
    expect(categoryFromStatus(403)).toBe('autorisation');
    expect(categoryFromStatus(422)).toBe('regle_metier');
    expect(categoryFromStatus(400)).toBe('validation');
    expect(categoryFromStatus(503)).toBe('technique');
    expect(new ApiError(404, { code: 'INTROUVABLE', message: 'm' }).categorie).toBe('introuvable');
    expect(isRetryable(new ApiError(503, { code: 'SERVICE_INDISPONIBLE', message: 'm' }))).toBe(true);
    expect(isRetryable(new ApiError(409, { code: 'VERSION_PERIMEE', message: 'm' }))).toBe(false);
  });

  it('a network failure is technical and worth trying again; any other error is technical, not retryable', () => {
    expect(isNetworkError(reseau())).toBe(true);
    expect(isRetryable(reseau())).toBe(true);
    expect(errorCategory(new Error('x'))).toBe('technique');
    expect(isRetryable(new Error('x'))).toBe(false);
  });

  it('a technical error gives its reference only when the message does not already carry it', () => {
    const avec = new ApiError(500, { code: 'ERREUR_INTERNE', message: 'Référence : c-42.', correlation: 'c-42' });
    const sans = new ApiError(500, { code: 'ERREUR_INTERNE', message: 'Erreur.', correlation: 'c-42' });
    expect(presentationErreur(avec).reference).toBeUndefined();
    expect(presentationErreur(sans).reference).toBe('c-42');
  });
});

describe('EtatErreur', () => {
  it('shows a short title, the server message and "Try again" for a network failure', () => {
    const onRetry = vi.fn();
    rendre(<EtatErreur error={reseau()} onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Serveur injoignable');
    expect(screen.getByText('Le serveur ne répond pas.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Réessayer' }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it('says what to do when trying again cannot help', () => {
    rendre(<EtatErreur error={new ApiError(404, { code: 'INTROUVABLE', message: "L'élément est introuvable." })} />);
    expect(screen.getByText('Élément introuvable')).toBeInTheDocument();
    expect(screen.getByText("L'élément est introuvable.")).toBeInTheDocument();
    expect(screen.getByText(/Revenez à la liste/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });

  it('gives the reference of a technical error, in the compact form for a card', () => {
    rendre(
      <EtatErreur
        compact
        error={new ApiError(500, { code: 'ERREUR_INTERNE', message: 'Erreur inattendue.', correlation: 'c-42' })}
      />,
    );
    expect(screen.getByRole('alert')).toHaveTextContent('Chargement impossible');
    expect(screen.getByText('c-42')).toHaveClass('fseg-code');
    expect(screen.getByRole('alert')).toHaveTextContent("Référence à communiquer à l'administrateur : c-42");
    expect(screen.getByText(/prévenez l'administrateur/)).toBeInTheDocument();
  });

  it('a refused access shows the access box, with the server message', () => {
    rendre(
      <EtatErreur
        error={
          new ApiError(403, {
            code: 'DROIT_INSUFFISANT',
            message: "Vous n'avez pas le droit.",
            categorie: 'autorisation',
          })
        }
        onRetry={() => {}}
      />,
    );
    expect(screen.getByText('Accès refusé')).toBeInTheDocument();
    expect(screen.getByText("Vous n'avez pas le droit.")).toBeInTheDocument();
    expect(screen.getByText(/adressez-vous à l'administrateur de l'application/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Réessayer' })).not.toBeInTheDocument();
  });
});

describe('ErreurAcces', () => {
  it('explains, without the error, that the right is missing and whom to ask', () => {
    rendre(<ErreurAcces compact />);
    expect(screen.getByRole('alert')).toHaveTextContent('Accès refusé');
    expect(screen.getByRole('alert')).toHaveTextContent("lui seul peut modifier les droits d'un compte");
  });
});

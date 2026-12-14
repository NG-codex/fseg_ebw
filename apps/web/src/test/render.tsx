import type { Moi } from '@fseg/contrats';
import { MantineProvider } from '@mantine/core';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { vi } from 'vitest';
import { AnneeProvider } from '../context/AnneeProvider';
import { cssVariablesResolver, theme } from '../theme';

/** Mocked API responses for a test, keyed by "METHOD /path" (without /api/v1 or query string). */
export type MockResponses = Record<string, unknown | ((body: unknown, url: URL) => unknown)>;

/**
 * Replaces `fetch` during a test: each `METHOD /path` call gets the declared response, otherwise 404.
 * A response `{ __status, ...body }` returns that HTTP status (e.g. 409 with `{ code, message }`).
 */
export function mockApi(responses: MockResponses) {
  const spy = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = new URL(String(input), 'http://localhost');
    const method = (init?.method ?? 'GET').toUpperCase();
    const key = `${method} ${url.pathname.replace(/^\/api\/v1/, '')}`;
    if (!(key in responses))
      return new Response(JSON.stringify({ code: 'INTROUVABLE', message: key }), { status: 404 });
    const declared = responses[key];
    const body = init?.body && typeof init.body === 'string' ? JSON.parse(init.body) : init?.body;
    const value = typeof declared === 'function' ? (declared as (b: unknown, u: URL) => unknown)(body, url) : declared;
    if (value && typeof value === 'object' && '__status' in value) {
      const { __status, ...rest } = value as { __status: number };
      return new Response(JSON.stringify(rest), { status: __status });
    }
    return new Response(value === undefined ? null : JSON.stringify(value), {
      status: value === undefined ? 204 : 200,
    });
  });
  vi.stubGlobal('fetch', spy);
  return spy;
}

/** Signed-in test account with the given rights (shape of `GET /moi`, `Moi` of @fseg/contrats). */
export function testMoi(droits: Moi['droits'], overrides: Partial<Moi> = {}): Moi {
  return {
    id: 'u1',
    identifiant: 'agent.test',
    nom: 'AGENT',
    prenoms: 'Test',
    langue: 'fr',
    doitChangerMotDePasse: false,
    profils: [{ code: 'GS', libelle: 'Gestionnaire de scolarité', libelleEn: 'Registrar', perimetre: null }],
    droits,
    phaseLivree: 1,
    ...overrides,
  };
}

/** Renders a component or page with the application providers, at a given address. */
export function renderWithProviders(
  element: ReactElement,
  { url = '/', pattern = '*' }: { url?: string; pattern?: string } = {},
) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false }, mutations: { retry: false } } });
  return render(
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver}>
      <QueryClientProvider client={queryClient}>
        <AnneeProvider>
          <MemoryRouter initialEntries={[url]}>
            <Routes>
              <Route path={pattern} element={element} />
            </Routes>
          </MemoryRouter>
        </AnneeProvider>
      </QueryClientProvider>
    </MantineProvider>,
  );
}

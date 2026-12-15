import '@mantine/core/styles.css';
import '@mantine/dates/styles.css';
import '@mantine/notifications/styles.css';
import './styles/global.css';
import './i18n';

import { MantineProvider } from '@mantine/core';
import { Notifications } from '@mantine/notifications';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { RouterProvider } from 'react-router-dom';
import { ApiError } from './api/client';
import { LangueDates } from './components/ChampDate';
import { AnneeProvider } from './context/AnneeProvider';
import { createAppRouter } from './routes/routes';
import { cssVariablesResolver, theme } from './theme';

/** A 4xx API error is never retried: only a network or server failure is, once. */
const shouldRetry = (failures: number, error: unknown) =>
  failures < 1 && !(error instanceof ApiError && error.status >= 400 && error.status < 500);

export function App() {
  const [queryClient] = useState(
    () => new QueryClient({ defaultOptions: { queries: { retry: shouldRetry, refetchOnWindowFocus: false } } }),
  );
  const [router] = useState(createAppRouter);
  return (
    <MantineProvider theme={theme} cssVariablesResolver={cssVariablesResolver} defaultColorScheme="light">
      <Notifications position="top-right" />
      <LangueDates>
        <QueryClientProvider client={queryClient}>
          <AnneeProvider>
            <RouterProvider router={router} />
          </AnneeProvider>
        </QueryClientProvider>
      </LangueDates>
    </MantineProvider>
  );
}

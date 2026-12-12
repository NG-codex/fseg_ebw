import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import { useMoi } from '../api/moi';
import { applyLanguage } from '../i18n';
import { mockApi, renderWithProviders, testMoi } from '../test/render';
import { LanguageSwitch } from './LanguageSwitch';

function EnTete() {
  const { data: moi } = useMoi();
  return moi ? <LanguageSwitch /> : null;
}

afterEach(() => applyLanguage('fr'));

describe('FR | EN switch', () => {
  it('stores the language of the account in lower case (PATCH /moi/langue)', async () => {
    let corps: unknown;
    mockApi({
      'GET /moi': testMoi({}),
      'PATCH /moi/langue': (body: unknown) => {
        corps = body;
        return undefined;
      },
    });
    renderWithProviders(<EnTete />);
    await userEvent.setup().click(await screen.findByRole('button', { name: 'EN' }));
    await waitFor(() => expect(corps).toEqual({ langue: 'en' }));
    expect(document.documentElement.lang).toBe('en');
  });
});

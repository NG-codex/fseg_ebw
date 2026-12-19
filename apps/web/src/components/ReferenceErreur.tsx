import { Trans } from 'react-i18next';

/** "Reference to give to the administrator: <correlation>" of a technical error, the reference in fixed width. */
export function ReferenceErreur({ reference }: { reference: string }) {
  return (
    <Trans
      i18nKey="commun.etatErreur.reference"
      values={{ reference }}
      components={{ code: <span className="fseg-code" /> }}
    />
  );
}

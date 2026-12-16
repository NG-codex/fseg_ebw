import type { ApercuModeleParametrage } from '@fseg/contrats';
import { Tabs } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { errorMessage } from '../../api/client';
import { Banner } from '../../components/Banner';
import { Loading } from '../../components/Loading';
import classes from './e27.module.css';

type Props = {
  apercu: ApercuModeleParametrage | undefined;
  chargement: boolean;
  erreur: unknown;
};

/** Colour of the cells of a column, as in Excel: yellow required, green drop-down list, grey computed, white free. */
const couleur = (c: ApercuModeleParametrage['feuilles'][number]['colonnes'][number]) =>
  c.nature === 'calculee'
    ? 'calcule'
    : c.nature === 'liste'
      ? 'liste'
      : c.nature === 'obligatoire'
        ? 'obligatoire'
        : 'libre';

/**
 * Preview of the workbook about to be downloaded (É-27, V50): one tab per sheet, the column titles coloured as in
 * Excel and the first rows of the current settings (nothing invented: an empty template shows empty sheets).
 */
export function ApercuClasseur({ apercu, chargement, erreur }: Props) {
  const { t } = useTranslation();
  if (erreur) return <Banner tone="danger">{errorMessage(erreur)}</Banner>;
  if (!apercu) return chargement ? <Loading /> : null;
  const premiere = apercu.feuilles[0]?.feuille ?? null;
  if (!premiere) return <p className={classes.aide}>{t('e27.apercu.aucuneFeuille')}</p>;

  return (
    <Tabs defaultValue={premiere} key={apercu.feuilles.map((f) => f.feuille).join()} keepMounted={false}>
      <Tabs.List>
        {apercu.feuilles.map((f) => (
          <Tabs.Tab key={f.feuille} value={f.feuille}>
            {t('e27.apercu.onglet', { nom: t(`e27.feuilles.${f.feuille}`), n: f.total })}
          </Tabs.Tab>
        ))}
      </Tabs.List>
      {apercu.feuilles.map((f) => (
        <Tabs.Panel key={f.feuille} value={f.feuille} pt={12}>
          <p className={classes.aide}>{t(`e27.descriptions.${f.feuille}`)}</p>
          <div className={classes.apercuDefile}>
            <table className={classes.apercuTable} aria-label={t('e27.apercu.tableau', { nom: f.nom })}>
              <thead>
                <tr>
                  <th scope="col" className={classes.apercuNumero} aria-hidden="true" />
                  {f.colonnes.map((c, i) => (
                    <th key={i} scope="col" data-type={couleur(c)}>
                      {c.libelle}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {f.lignes.map((l, i) => (
                  <tr key={i}>
                    <td className={classes.apercuNumero}>{i + 2}</td>
                    {l.map((v, j) => (
                      <td key={j} data-type={f.colonnes[j] ? couleur(f.colonnes[j]) : undefined}>
                        {v}
                      </td>
                    ))}
                  </tr>
                ))}
                {f.lignes.length === 0 && (
                  <tr>
                    <td className={classes.apercuNumero}>2</td>
                    {f.colonnes.map((c, j) => (
                      <td key={j} data-type={couleur(c)} />
                    ))}
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {f.lignes.length === 0 && <p className={classes.apercuVide}>{t('e27.apercu.vide')}</p>}
          {f.total > f.lignes.length && (
            <p className={classes.aide}>{t('e27.apercu.suite', { count: f.total - f.lignes.length })}</p>
          )}
        </Tabs.Panel>
      ))}
    </Tabs>
  );
}

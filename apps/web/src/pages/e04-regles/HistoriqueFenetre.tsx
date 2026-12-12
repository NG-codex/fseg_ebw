import type { JeuReglesVue } from '@fseg/contrats';
import { Button } from '@mantine/core';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FenetreDetail } from '../../components/FenetreDetail';
import { StatusBadge } from '../../components/StatusBadge';
import { formatDateTime } from '../../i18n/formats';
import { comparerParametres, LIBELLES_PARAMETRES } from './comparaison';
import classes from './e04.module.css';
import { libelleVersion, TONS_STATUT } from './libellesVersion';

type Props = {
  opened: boolean;
  onClose: () => void;
  versions: JeuReglesVue[];
  anneeLibelle: string;
  /** Version shown on the screen: the comparison is made against it. */
  affichee: JeuReglesVue | undefined;
  onSelect: (id: string) => void;
};

/** Full history (`lg`): version, date, author, validated by, status; « Compare » lists what differs from the version shown. */
export function HistoriqueFenetre({ opened, onClose, versions, anneeLibelle, affichee, onSelect }: Props) {
  const { t } = useTranslation();
  const [comparee, setComparee] = useState<JeuReglesVue | null>(null);
  const ecarts = comparee && affichee ? comparerParametres(comparee.parametres, affichee.parametres) : [];
  const valeur = (chemin: string, v: unknown): string => {
    if (v === undefined || v === null) return '—';
    if (typeof v === 'boolean') {
      const groupe = LIBELLES_PARAMETRES[chemin]?.valeurs;
      return groupe ? t(`e04.valeurs.${groupe}.${String(v)}`) : t(v ? 'commun.oui' : 'commun.non');
    }
    if (Array.isArray(v)) return t('e04.historique.liste', { count: v.length });
    const groupe = LIBELLES_PARAMETRES[chemin]?.valeurs;
    return groupe ? t(`e04.valeurs.${groupe}.${String(v)}`, { defaultValue: String(v) }) : String(v);
  };

  return (
    <FenetreDetail
      opened={opened}
      onClose={() => {
        setComparee(null);
        onClose();
      }}
      size="lg"
      title={t('e04.historique.titre')}
    >
      <table className={classes.historique}>
        <thead>
          <tr>
            <th>{t('e04.historique.colonnes.version')}</th>
            <th>{t('e04.historique.colonnes.date')}</th>
            <th>{t('e04.historique.colonnes.auteur')}</th>
            <th>{t('e04.historique.colonnes.validePar')}</th>
            <th>{t('e04.historique.colonnes.statut')}</th>
            <th aria-label={t('e04.historique.colonnes.actions')} />
          </tr>
        </thead>
        <tbody>
          {versions.map((v) => (
            <tr
              key={v.id}
              className={v.id === affichee?.id ? classes.versionActive : undefined}
              onClick={() => onSelect(v.id)}
            >
              <td className={classes.version}>{libelleVersion(anneeLibelle, v.numero)}</td>
              <td>{formatDateTime(v.creeLe)}</td>
              <td>{v.creePar ?? '—'}</td>
              <td>{v.validePar ?? '—'}</td>
              <td>
                <StatusBadge tone={TONS_STATUT[v.statut]}>{t(`e04.statuts.${v.statut}`)}</StatusBadge>
              </td>
              <td onClick={(e) => e.stopPropagation()}>
                {v.id !== affichee?.id && (
                  <Button size="xs" variant="default" onClick={() => setComparee(v)}>
                    {t('e04.historique.comparer')}
                  </Button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      {comparee && affichee && (
        <section
          aria-label={t('e04.historique.comparaison', {
            a: libelleVersion(anneeLibelle, comparee.numero),
            b: libelleVersion(anneeLibelle, affichee.numero),
          })}
        >
          <h3 className={classes.carteTitre} style={{ margin: '8px 0', fontSize: 15, color: 'var(--fseg-primary)' }}>
            {t('e04.historique.comparaison', {
              a: libelleVersion(anneeLibelle, comparee.numero),
              b: libelleVersion(anneeLibelle, affichee.numero),
            })}
          </h3>
          {ecarts.length === 0 ? (
            <span className={classes.liste}>{t('e04.historique.identiques')}</span>
          ) : (
            <table className={classes.historique}>
              <thead>
                <tr>
                  <th>{t('e04.historique.colonnes.parametre')}</th>
                  <th>{libelleVersion(anneeLibelle, comparee.numero)}</th>
                  <th>{libelleVersion(anneeLibelle, affichee.numero)}</th>
                </tr>
              </thead>
              <tbody>
                {ecarts.map((e) => (
                  <tr key={e.chemin}>
                    <td>{LIBELLES_PARAMETRES[e.chemin] ? t(LIBELLES_PARAMETRES[e.chemin]!.champ) : e.chemin}</td>
                    <td>{valeur(e.chemin, e.avant)}</td>
                    <td>
                      <strong>{valeur(e.chemin, e.apres)}</strong>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      )}
    </FenetreDetail>
  );
}

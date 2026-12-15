import type { Annee } from '@fseg/contrats';
import { Button, Group } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { useActionAnnee, useAnnees, useDupliquerMaquette } from '../../api/parametrage';
import { ActionDesactivee } from '../../components/ActionDesactivee';
import { ConfirmationSensible } from '../../components/ConfirmationSensible';
import { Icon } from '../../components/Icon';
import { notifySuccess } from '../../components/notifications';
import { StatusBadge, type Tone } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { useUrlModal } from '../../components/useUrlModal';
import { useAnnee } from '../../context/annee';
import { SiDroit } from '../../droits/SiDroit';
import { useDroits } from '../../droits/useDroits';
import { formatDate, formatNumber } from '../../i18n/formats';
import { PageHeader } from '../../layout/PageHeader';
import { AnneeFormulaire } from './AnneeFormulaire';
import classes from './e03.module.css';
import { OngletsE03 } from './OngletsE03';

/** Status shown for a year: in preparation until its opening is validated, open, closed (V06). */
type Etat = 'PREPARATION' | 'OUVERTE' | 'CLOTUREE';
const etatAnnee = (a: Annee): Etat =>
  a.statut === 'CLOTUREE' ? 'CLOTUREE' : a.statut === 'OUVERTE' ? 'OUVERTE' : 'PREPARATION';
const TONS: Record<Etat, Tone> = { PREPARATION: 'warning', OUVERTE: 'success', CLOTUREE: 'neutral' };

type Confirmation = { action: 'dupliquer' | 'valider' | 'cloturer'; annee: Annee; source?: Annee };

/** É-03, V06 — academic years: creation, duplication of the previous maquette, opening validation, closing. */
export function VueAnnees() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const navigate = useNavigate();
  const { select } = useAnnee();
  const { data = [], isLoading } = useAnnees(can('F-01'));
  const annees = useMemo(() => [...data].sort((a, b) => b.libelle.localeCompare(a.libelle)), [data]);
  const nouveau = useUrlModal('nouveau');
  const [confirmation, setConfirmation] = useState<Confirmation | null>(null);
  const [highlighted, setHighlighted] = useState<string | null>(null);
  const dupliquer = useDupliquerMaquette();
  const valider = useActionAnnee('valider');
  const cloturer = useActionAnnee('cloturer');
  const mutation =
    confirmation?.action === 'dupliquer' ? dupliquer : confirmation?.action === 'valider' ? valider : cloturer;

  const consulter = (a: Annee) => {
    select(a.id);
    navigate('/parametrage/maquette');
  };

  const columns = useMemo<ColumnDef<Annee, unknown>[]>(() => {
    const precedente = (a: Annee) => annees.find((x) => x.libelle < a.libelle);
    return [
      {
        accessorKey: 'libelle',
        header: t('e03.annees.colonnes.annee'),
        cell: ({ row }) => (
          <button
            type="button"
            className={row.original.statut === 'CLOTUREE' ? classes.anneeCloturee : classes.annee}
            onClick={(e) => {
              e.stopPropagation();
              consulter(row.original);
            }}
          >
            {row.original.libelle}
          </button>
        ),
      },
      {
        accessorKey: 'dateDebut',
        header: t('e03.annees.colonnes.debut'),
        cell: ({ row }) => <span className={classes.nowrap}>{formatDate(row.original.dateDebut)}</span>,
      },
      {
        accessorKey: 'dateFin',
        header: t('e03.annees.colonnes.fin'),
        cell: ({ row }) => <span className={classes.nowrap}>{formatDate(row.original.dateFin)}</span>,
      },
      {
        id: 'statut',
        accessorFn: etatAnnee,
        header: t('e03.annees.colonnes.statut'),
        cell: ({ row }) => {
          const etat = etatAnnee(row.original);
          return <StatusBadge tone={TONS[etat]}>{t(`e03.annees.etats.${etat}`)}</StatusBadge>;
        },
      },
      {
        accessorKey: 'formations',
        header: t('e03.annees.colonnes.formations'),
        meta: { alignRight: true },
        cell: ({ row }) => formatNumber(row.original.formations),
      },
      {
        accessorKey: 'inscrits',
        header: t('e03.annees.colonnes.inscrits'),
        meta: { alignRight: true },
        cell: ({ row }) =>
          row.original.inscrits ? (
            <strong>{formatNumber(row.original.inscrits)}</strong>
          ) : (
            <span className={classes.secondaire}>—</span>
          ),
      },
      {
        id: 'actions',
        header: t('e03.annees.colonnes.actions'),
        enableSorting: false,
        meta: { width: 340 },
        cell: ({ row }) => {
          const a = row.original;
          const etat = etatAnnee(a);
          const source = precedente(a);
          return (
            <Group gap={8} onClick={(e) => e.stopPropagation()}>
              {etat === 'PREPARATION' && source && can('F-04', 'E') && (
                <ActionDesactivee
                  size="xs"
                  variant="outline"
                  leftSection={<Icon name="content_copy" size={16} />}
                  reason={a.formations > 0 ? t('e03.annees.dejaFormations', { annee: a.libelle }) : null}
                  onClick={() => setConfirmation({ action: 'dupliquer', annee: a, source })}
                >
                  {t('e03.annees.reprendre', { annee: source.libelle })}
                </ActionDesactivee>
              )}
              {etat === 'PREPARATION' && can('F-01', 'V') && (
                <Button
                  size="xs"
                  leftSection={<Icon name="verified" size={16} />}
                  onClick={() => setConfirmation({ action: 'valider', annee: a })}
                >
                  {t('e03.annees.validerOuverture')}
                </Button>
              )}
              {etat === 'OUVERTE' && can('F-01', 'V') && (
                <Button
                  size="xs"
                  variant="outline"
                  color="brick"
                  leftSection={<Icon name="lock" size={16} />}
                  onClick={() => setConfirmation({ action: 'cloturer', annee: a })}
                >
                  {t('e03.annees.cloturer')}
                </Button>
              )}
              {etat === 'CLOTUREE' && (
                <Button
                  size="xs"
                  variant="default"
                  leftSection={<Icon name="visibility" size={16} />}
                  onClick={() => consulter(a)}
                >
                  {t('commun.actions.consulter')}
                </Button>
              )}
            </Group>
          );
        },
      },
    ];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [t, annees, can]);

  const confirmer = (motif: string) => {
    if (!confirmation) return;
    const { action, annee, source } = confirmation;
    const fini = (cle: string) => () => {
      notifySuccess(t(cle, { annee: annee.libelle, source: source?.libelle }));
      setHighlighted(annee.id);
      setConfirmation(null);
    };
    if (action === 'dupliquer' && source)
      dupliquer.mutate({ anneeId: annee.id, source: source.id }, { onSuccess: fini('e03.annees.dupliquee') });
    else if (action === 'valider')
      valider.mutate({ id: annee.id, version: annee.version }, { onSuccess: fini('e03.annees.validee') });
    else cloturer.mutate({ id: annee.id, version: annee.version, motif }, { onSuccess: fini('e03.annees.cloturee') });
  };

  // Summary sentence (v3): years recorded, and the open one.
  const ouverte = annees.find((a) => etatAnnee(a) === 'OUVERTE');
  const sousTitre = isLoading
    ? undefined
    : [
        t('e03.annees.sousTitre', { count: annees.length, n: formatNumber(annees.length) }),
        ouverte ? t('e03.annees.ouverte', { annee: ouverte.libelle }) : null,
      ]
        .filter(Boolean)
        .join(' ');

  return (
    <>
      <PageHeader
        title={t('e03.annees.titre')}
        subtitle={sousTitre}
        breadcrumbs={[{ label: t('menu.parametrage') }, { label: t('e03.annees.titre') }]}
        actions={
          <SiDroit fonction="F-01" niveau="E">
            <Button leftSection={<Icon name="add" size={20} />} onClick={() => nouveau.open()}>
              {t('e03.annees.nouvelle')}
            </Button>
          </SiDroit>
        }
      />
      <OngletsE03 />
      <div className={classes.carteListe}>
        <TableauListe
          ariaLabel={t('e03.annees.liste')}
          columns={columns}
          data={annees}
          getRowId={(a) => a.id}
          loading={isLoading}
          highlightedRowId={highlighted}
          empty={{
            title: t('e03.annees.vide.titre'),
            text: t('e03.annees.vide.texte'),
            action: can('F-01', 'E') ? (
              <Button variant="default" leftSection={<Icon name="add" size={18} />} onClick={() => nouveau.open()}>
                {t('e03.annees.nouvelle')}
              </Button>
            ) : undefined,
          }}
        />
        <div className={classes.noteListe}>
          <Icon name="verified_user" size={16} color="var(--fseg-primary)" />
          {t('e03.annees.noteValidation')}
        </div>
      </div>

      <AnneeFormulaire
        opened={nouveau.opened}
        onClose={nouveau.close}
        derniere={annees[0]}
        onSaved={(id) => setHighlighted(id)}
      />
      {confirmation && (
        <ConfirmationSensible
          opened
          onClose={() => setConfirmation(null)}
          title={t(`e03.annees.confirmer.${confirmation.action}.titre`, {
            annee: confirmation.annee.libelle,
            source: confirmation.source?.libelle,
          })}
          consequences={t(`e03.annees.confirmer.${confirmation.action}.consequences`, {
            annee: confirmation.annee.libelle,
            source: confirmation.source?.libelle,
            formations: formatNumber(confirmation.source?.formations ?? 0),
          })}
          confirmLabel={t(`e03.annees.confirmer.${confirmation.action}.bouton`)}
          confirmIcon={
            confirmation.action === 'cloturer'
              ? 'lock'
              : confirmation.action === 'valider'
                ? 'verified'
                : 'content_copy'
          }
          requireAcknowledgement={confirmation.action === 'cloturer'}
          requireMotif={confirmation.action === 'cloturer'}
          submitting={mutation.isPending}
          error={mutation.error}
          onConfirm={confirmer}
        />
      )}
    </>
  );
}

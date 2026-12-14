import type { Compte } from '@fseg/contrats';
import { Button, Checkbox, Chip, Group, Select } from '@mantine/core';
import type { ColumnDef } from '@tanstack/react-table';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useCompte, useComptes, useHabilitations, type FiltresComptes } from '../../api/comptes';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import { TableauListe } from '../../components/TableauListe';
import { useUrlModal } from '../../components/useUrlModal';
import { SiDroit } from '../../droits/SiDroit';
import { useDroits } from '../../droits/useDroits';
import { PageHeader } from '../../layout/PageHeader';
import { AffectationsSignalees } from './AffectationsSignalees';
import {
  etatAffiche,
  libelleDerniereConnexion,
  libelleEtat,
  libelleProfil,
  nomComplet,
  perimetreCompte,
  TONS_ETAT,
} from './affichage';
import classes from './Comptes.module.css';
import { DetailCompte } from './DetailCompte';
import { FormulaireCompte } from './FormulaireCompte';
import { MotDePasseRemis, type RemiseMotDePasse } from './MotDePasseRemis';

type FiltreStatut = NonNullable<FiltresComptes['statut']> | 'TOUS';
const STATUTS: FiltreStatut[] = ['TOUS', 'ACTIF', 'DESACTIVE', 'BLOQUE', 'SUPPRIME'];
/** "Without sign-in for 90 days" filter of the spec (a display filter, not a management rule). */
const JOURS_SANS_CONNEXION = 90;

/**
 * É-20 Accounts (`/administration/comptes`, F-52, F-53), mockups V37, V47, V52: list with filters; creation,
 * detail and edit in modals reflected in the address (`?nouveau=1`, `?detail=<id>`, `&modifier=1`, rule 9);
 * profiles waiting for validation or reported to the faculty head (F-53).
 */
export function PageComptes() {
  const { t } = useTranslation();
  const { can } = useDroits();
  const nouveau = useUrlModal('nouveau');
  const detail = useUrlModal('detail');
  const modifier = useUrlModal('modifier');
  const [filtres, setFiltres] = useState<FiltresComptes>({});
  const [remise, setRemise] = useState<RemiseMotDePasse | null>(null);
  const [misEnAvant, setMisEnAvant] = useState<string | null>(null);
  const lireComptes = can('F-52');
  const { data, isLoading } = useComptes(filtres, lireComptes);
  const { data: habilitations } = useHabilitations(can('F-53'));
  const { data: compteModifie } = useCompte(modifier.opened ? detail.value : null);

  const [, setParams] = useSearchParams();
  const changerFiltres = (f: Partial<FiltresComptes>) => setFiltres((actuels) => ({ ...actuels, ...f }));

  const columns = useMemo<ColumnDef<Compte, unknown>[]>(
    () => [
      {
        id: 'identifiant',
        header: t('e20.colonnes.identifiant'),
        accessorFn: (u) => u.identifiant,
        cell: ({ row }) => <span className={classes.identifiant}>{row.original.identifiant}</span>,
      },
      { id: 'nom', header: t('e20.colonnes.nom'), accessorFn: (u) => nomComplet(u) },
      {
        id: 'profils',
        header: t('e20.colonnes.profils'),
        enableSorting: false,
        cell: ({ row }) => (
          <div className={classes.badges}>
            {row.original.affectations
              .filter((a) => a.actif)
              .map((a) => (
                <StatusBadge key={a.id} tone={a.enAttenteValidation ? 'warning' : 'success'}>
                  {a.enAttenteValidation
                    ? t('e20.profils.enAttente', { profil: libelleProfil(a.profil, habilitations, a) })
                    : libelleProfil(a.profil, habilitations, a)}
                </StatusBadge>
              ))}
          </div>
        ),
      },
      {
        id: 'perimetre',
        header: t('e20.colonnes.perimetre'),
        enableSorting: false,
        cell: ({ row }) => <span className={classes.secondaire}>{perimetreCompte(row.original.affectations, t)}</span>,
      },
      {
        id: 'derniereConnexion',
        header: t('e20.colonnes.derniereConnexion'),
        accessorFn: (u) => u.derniereConnexion ?? '',
        cell: ({ row }) => (
          <span className={classes.nombres}>{libelleDerniereConnexion(row.original.derniereConnexion, t)}</span>
        ),
      },
      {
        id: 'etat',
        header: t('e20.colonnes.etat'),
        accessorFn: (u) => etatAffiche(u),
        meta: { alignRight: true },
        cell: ({ row }) => (
          <StatusBadge tone={TONS_ETAT[etatAffiche(row.original)]}>{libelleEtat(row.original, t)}</StatusBadge>
        ),
      },
    ],
    [t, habilitations],
  );

  const fermerDetail = () =>
    setParams((p) => {
      const suivant = new URLSearchParams(p);
      suivant.delete('detail');
      suivant.delete('modifier');
      return suivant;
    });

  const actifs = data?.filter((u) => etatAffiche(u) === 'ACTIF').length ?? 0;
  const filtre = !!(filtres.statut || filtres.profil || filtres.sansConnexionDepuis);

  return (
    <>
      <PageHeader
        title={t('e20.comptes.titre')}
        breadcrumbs={[{ label: t('menu.administration') }, { label: t('e20.comptes.titre') }]}
        actions={
          <SiDroit fonction="F-52" niveau="E">
            <Button
              leftSection={<Icon name="person_add" size={18} />}
              onClick={() => nouveau.open()}
              disabled={!habilitations}
            >
              {t('e20.comptes.nouveau')}
            </Button>
          </SiDroit>
        }
      />

      {lireComptes && (
        <TableauListe
          columns={columns}
          data={data ?? []}
          getRowId={(u) => u.id}
          title={t('e20.comptes.liste')}
          count={
            data && `${t('e20.comptes.nombre', { count: data.length })} · ${t('e20.comptes.actifs', { count: actifs })}`
          }
          loading={isLoading}
          filters={
            <Group gap="lg" wrap="wrap">
              <Group gap="xs" wrap="nowrap" role="group" aria-label={t('e20.filtres.statut')}>
                <span className={classes.filtreLibelle}>{t('e20.filtres.statut')}</span>
                <Chip.Group
                  multiple={false}
                  value={filtres.statut ?? 'TOUS'}
                  onChange={(v) =>
                    changerFiltres({ statut: v === 'TOUS' ? undefined : (v as NonNullable<FiltresComptes['statut']>) })
                  }
                >
                  <Group gap={6}>
                    {STATUTS.map((s) => (
                      <Chip key={s} value={s} size="xs" variant="outline" color="forest">
                        {t(`e20.filtres.statuts.${s}`)}
                      </Chip>
                    ))}
                  </Group>
                </Chip.Group>
              </Group>
              {habilitations && (
                <Select
                  aria-label={t('e20.filtres.profil')}
                  placeholder={t('e20.filtres.tousProfils')}
                  clearable
                  size="xs"
                  w={220}
                  value={filtres.profil ?? null}
                  onChange={(v) => changerFiltres({ profil: v ?? undefined })}
                  data={habilitations.profils.map((p) => ({
                    value: p.code,
                    label: libelleProfil(p.code, habilitations),
                  }))}
                />
              )}
              <Checkbox
                size="xs"
                label={t('e20.filtres.sansConnexion90j')}
                checked={!!filtres.sansConnexionDepuis}
                onChange={(e) =>
                  changerFiltres({ sansConnexionDepuis: e.currentTarget.checked ? JOURS_SANS_CONNEXION : undefined })
                }
              />
            </Group>
          }
          empty={{ title: filtre ? t('commun.liste.videFiltre') : t('e20.comptes.vide') }}
          onRowClick={(u) => detail.open(u.id)}
          selectedRowId={detail.value}
          highlightedRowId={misEnAvant}
          ariaLabel={t('e20.comptes.liste')}
        />
      )}

      <SiDroit fonction="F-53">
        <AffectationsSignalees habilitations={habilitations} />
      </SiDroit>

      {nouveau.opened && habilitations && (
        <FormulaireCompte
          opened
          onClose={nouveau.close}
          habilitations={habilitations}
          onCree={(r) => {
            nouveau.close();
            setMisEnAvant(r.compte.id);
            setRemise({
              identifiant: r.compte.identifiant,
              nomComplet: nomComplet(r.compte),
              motDePasse: r.motDePasseProvisoire,
              le: new Date().toISOString(),
            });
          }}
        />
      )}

      {lireComptes && detail.value && !modifier.opened && (
        <DetailCompte
          id={detail.value}
          habilitations={habilitations}
          onClose={fermerDetail}
          onModifier={() => modifier.open()}
          onMotDePasse={setRemise}
        />
      )}

      {detail.value && modifier.opened && habilitations && compteModifie && (
        <FormulaireCompte opened onClose={modifier.close} habilitations={habilitations} compte={compteModifie} />
      )}

      <MotDePasseRemis remise={remise} onClose={() => setRemise(null)} />
    </>
  );
}

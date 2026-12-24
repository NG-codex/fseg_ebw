import type { LotImportVue, TypeImportDisponible } from '@fseg/contrats';
import { Button, Checkbox, Select } from '@mantine/core';
import { useMemo, useState, type DragEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
  etapeImport,
  telechargerModele,
  telechargerRejets,
  useAbandonnerImport,
  useCorrespondanceImport,
  useDeposerImport,
  useExecuterImport,
  useLotImport,
} from '../api/imports';
import { useFormations, useMaquettes } from '../api/referentiel';
import { formatAmount, formatDate, formatDateTime, formatNote, formatNumber, localized } from '../i18n/formats';
import { ActionDesactivee } from './ActionDesactivee';
import classes from './AssistantImport.module.css';
import { Banner } from './Banner';
import { ConfirmationSensible } from './ConfirmationSensible';
import { Icon } from './Icon';
import { Loading } from './Loading';
import { ModalError } from './ModalError';
import { notifyError, notifySuccess } from './notifications';
import { StatusBadge } from './StatusBadge';

type Detail = LotImportVue['details'][number];

type Props = {
  /** Import types the account may run (E right on F-07, F-17, F-71). */
  types: readonly TypeImportDisponible[];
  /** Type chosen in the address (`?type=`). */
  type: TypeImportDisponible;
  onTypeChange: (type: TypeImportDisponible) => void;
  /** Batch being analysed or consulted (`?lot=`), null before the upload. */
  lotId: string | null;
  onLotChange: (id: string | null) => void;
  /** Academic year of the import. */
  anneeId?: string;
  /** Links shown once the lines are written ("See the students"). */
  apresImport?: (lot: LotImportVue) => ReactNode;
};

/** Upload size checked before sending (É-05: 10 MB; the server refuses a larger file anyway). */
const TAILLE_MAX = 10 * 1024 * 1024;
/** Columns of the preview of each type ("formation" = niveau – spécialité). */
const APERCU: Record<TypeImportDisponible, readonly string[]> = {
  ETUDIANTS: ['matricule', 'nomsPrenoms', 'dateNaissance', 'formation', 'statut'],
  NOTES_TD: ['matricule', 'nomsPrenoms', 'presenceParticipation', 'controleContinu', 'noteTd'],
  ACQUIS_HISTORIQUES: [
    'matricule',
    'nomsPrenoms',
    'anneeLibelle',
    'niveau',
    'code',
    'noteFinale',
    'resultat',
    'referencePv',
  ],
  ARRIERES: ['matricule', 'nomsPrenoms', 'anneeLibelle', 'formation', 'du1', 'montantDu'],
  PARAMETRAGE: [],
};
const IGNORER = '__ignorer';
type Filtre = 'toutes' | 'acceptees' | 'rejetees' | 'differences';

const STATUTS_INSCRIPTION = ['NOUVEAU', 'REDOUBLANT', 'PASSAGE_CONDITIONNEL'];

/** Value of a preview cell: names joined, ISO dates as DD/MM/YYYY, marks with the language's separator. */
function valeurApercu(detail: Detail, code: string): string {
  const a = detail.apercu;
  const note = (v: string | null | undefined) => (v && /^\d+(\.\d+)?$/.test(v) ? formatNote(v) : (v ?? ''));
  const montant = (v: number | null | undefined) => (v === null || v === undefined ? '' : formatAmount(v));
  switch (code) {
    case 'matricule':
      return a.matricule ?? '';
    case 'nomsPrenoms':
      return [a.noms, a.prenoms].filter(Boolean).join(' ');
    case 'dateNaissance':
      return a.dateNaissance && /^\d{4}-\d{2}-\d{2}/.test(a.dateNaissance)
        ? formatDate(a.dateNaissance)
        : (a.dateNaissance ?? '');
    case 'formation':
      return [a.niveau, a.specialite].filter(Boolean).join(' – ');
    case 'presenceParticipation':
      return note(a.notesTd?.presenceParticipation);
    case 'controleContinu':
      return note(a.notesTd?.controleContinu);
    case 'noteTd':
      return note(a.notesTd?.total);
    case 'anneeLibelle':
      return a.acquis?.anneeLibelle ?? a.arriere?.anneeLibelle ?? '';
    case 'du1':
      return montant(a.arriere?.paye);
    case 'montantDu':
      return montant(a.arriere?.montantDu);
    case 'niveau':
    case 'code':
    case 'resultat':
    case 'referencePv':
      return a.acquis?.[code] ?? '';
    case 'noteFinale':
      return note(a.acquis?.noteFinale);
    default:
      return '';
  }
}

const texte = (v: unknown) => (v === null || v === undefined || v === '' ? '—' : String(v));

/**
 * Three-step import wizard (mockup V19, É-05): (1) type and upload of an Excel or CSV file, (2) column mapping and
 * preview of the accepted and rejected lines, (3) summary, "I checked the preview" and import in one transaction.
 * Nothing is written before "Import" (É-05 criterion 1).
 */
export function AssistantImport({ types, type, onTypeChange, lotId, onLotChange, anneeId, apresImport }: Props) {
  const { t } = useTranslation();
  const lotQuery = useLotImport(lotId);
  const lot = lotId ? lotQuery.data : undefined;
  const typeCourant = lot?.type ?? type;
  const peutImporter = types.includes(typeCourant);
  const etape = etapeImport(lot);

  const deposer = useDeposerImport();
  const correspondance = useCorrespondanceImport(lot?.id);
  const executer = useExecuterImport(lot?.id);
  const abandonner = useAbandonnerImport();

  const [matiereId, setMatiereId] = useState<string | null>(null);
  const [erreurFichier, setErreurFichier] = useState<string | null>(null);
  const [survol, setSurvol] = useState(false);
  const [filtre, setFiltre] = useState<Filtre>('toutes');
  const [verifie, setVerifie] = useState(false);
  const [confirmerAbandon, setConfirmerAbandon] = useState(false);

  // NOTES_TD: one course per file (RG-51), chosen among the courses of the year's curricula.
  const notesTd = typeCourant === 'NOTES_TD' && !lot;
  const { data: formations = [] } = useFormations(anneeId, notesTd);
  const maquettes = useMaquettes(
    formations.map((f) => f.id),
    notesTd,
  );
  const matieres = useMemo(() => {
    const seen = new Map<string, string>();
    for (const q of maquettes)
      for (const ue of q.data?.ues ?? [])
        for (const m of ue.matieres)
          seen.set(m.id, `${m.code} – ${localized(m.intitule, m.intituleEn)} (${q.data?.formation.intitule ?? ''})`);
    return [...seen].map(([value, label]) => ({ value, label })).sort((a, b) => a.label.localeCompare(b.label));
  }, [maquettes]);

  const optionsChamps = [
    { value: IGNORER, label: t('e05.correspondance.ignorer') },
    ...(lot?.champsAttendus ?? []).map((c) => ({
      value: c.champ,
      label: c.obligatoire ? `${c.libelle} *` : c.libelle,
    })),
  ];
  const libelleChamp = (champ: string) => lot?.champsAttendus.find((c) => c.champ === champ)?.libelle ?? champ;

  const choisirFichier = (file: File | undefined) => {
    if (!file) return;
    setErreurFichier(null);
    if (!/\.(xlsx|csv)$/i.test(file.name)) return setErreurFichier(t('e05.depot.formatRefuse', { nom: file.name }));
    if (file.size > TAILLE_MAX) return setErreurFichier(t('e05.depot.tropVolumineux', { nom: file.name }));
    deposer.mutate(
      {
        type: typeCourant,
        fichier: file,
        anneeId,
        matiereId: typeCourant === 'NOTES_TD' ? (matiereId ?? undefined) : undefined,
      },
      {
        onSuccess: (nouveau) => {
          setVerifie(false);
          setFiltre('toutes');
          onLotChange(nouveau.id);
        },
      },
    );
  };
  const depotBloque = !peutImporter || deposer.isPending || (typeCourant === 'NOTES_TD' && !matiereId);
  const onDrop = (e: DragEvent<HTMLLabelElement>) => {
    e.preventDefault();
    setSurvol(false);
    if (!depotBloque) choisirFichier(e.dataTransfer.files[0]);
  };

  const changerMapping = (colonne: number, champ: string | null) => {
    if (!lot) return;
    const suivante: Record<string, string> = Object.fromEntries(
      Object.entries(lot.correspondance).filter(([k, v]) => k !== String(colonne) && v !== champ),
    );
    if (champ && champ !== IGNORER) suivante[String(colonne)] = champ;
    correspondance.mutate(suivante);
  };

  const importer = () =>
    executer.mutate(undefined, {
      onSuccess: (fait) =>
        notifySuccess(t('e05.resume.succes', { count: fait.acceptees, n: formatNumber(fait.acceptees) })),
    });
  const abandonnerLot = () => {
    if (!lot) return;
    abandonner.mutate(lot.id, {
      onSuccess: () => {
        setConfirmerAbandon(false);
        notifySuccess(t('e05.resume.abandonSucces'));
        onLotChange(null);
      },
    });
  };
  const telecharger = (action: () => Promise<void>) => action().catch(notifyError);

  const raisonImport = !lot
    ? null
    : etape === 2
      ? t('e05.resume.raisonManquants')
      : lot.acceptees === 0
        ? t('e05.resume.raisonAucune')
        : !verifie
          ? t('e05.resume.raisonVerifier')
          : null;

  const details = lot?.details ?? [];
  const differences = details.flatMap((d) =>
    d.differences.map((diff) => ({ ligne: d.ligne, reference: d.apercu.matricule ?? '', ...diff })),
  );
  const lignesFiltrees =
    filtre === 'acceptees'
      ? details.filter((d) => d.statut === 'ACCEPTEE')
      : filtre === 'rejetees'
        ? details.filter((d) => d.statut === 'REJETEE')
        : details;
  const colonnesApercu = APERCU[typeCourant];
  /** Registration status codes are shown in words; any other value as it is. */
  const libelleStatut = (v: unknown) =>
    typeof v === 'string' && STATUTS_INSCRIPTION.includes(v) ? t(`e07.statuts.${v}`) : texte(v);
  const valeurDifference = (champ: string, v: unknown) => (champ === 'statut' ? libelleStatut(v) : texte(v));

  const etapes = [
    { n: 1, nom: t('e05.etapes.depot') },
    { n: 2, nom: t('e05.etapes.correspondance') },
    { n: 3, nom: t('e05.etapes.resume') },
  ];

  return (
    <div className={classes.root}>
      <ol className={classes.steps} aria-label={t('e05.etapes.aria')}>
        {etapes.map(({ n, nom }) => {
          const fait = n < etape || etape === 4;
          const courant = n === Math.min(etape, 3) && etape !== 4;
          return (
            <li
              key={n}
              className={`${classes.step} ${fait ? classes.stepDone : ''} ${courant ? classes.stepCurrent : ''}`}
              aria-current={courant ? 'step' : undefined}
            >
              <span className={classes.stepDot}>{fait ? <Icon name="check" size={16} /> : n}</span>
              <span className={classes.stepText}>
                <span className={classes.stepLabel}>{t('e05.etapes.n', { n })}</span>
                <span className={classes.stepName}>{nom}</span>
              </span>
            </li>
          );
        })}
      </ol>

      {lotId && lotQuery.isLoading && <Loading />}
      {lotId && lotQuery.isError && (
        <Banner
          tone="danger"
          action={
            <Button size="xs" variant="default" onClick={() => onLotChange(null)}>
              {t('e05.resume.nouveau')}
            </Button>
          }
        >
          {t('e05.depot.lotIntrouvable')}
        </Banner>
      )}

      <section className={classes.card} aria-labelledby="e05-etape-1">
        <div className={classes.depotRow}>
          <div className={classes.depotLeft}>
            <h2 id="e05-etape-1" className={classes.cardTitle}>
              {t('e05.depot.titre')}
            </h2>
            <fieldset className={classes.types} aria-label={t('e05.depot.typeAria')}>
              {types.length === 0 && lot && (
                <span className={`${classes.type} ${classes.typeActive}`}>{t(`e05.types.${lot.type}`)}</span>
              )}
              {types.map((ty) => {
                const actif = ty === typeCourant;
                const bloque = !!lot && !actif;
                return (
                  <label
                    key={ty}
                    className={`${classes.type} ${actif ? classes.typeActive : ''} ${bloque ? classes.typeDisabled : ''}`}
                  >
                    <input
                      type="radio"
                      name="e05-type"
                      value={ty}
                      checked={actif}
                      disabled={bloque}
                      onChange={() => onTypeChange(ty)}
                    />
                    <span>{t(`e05.types.${ty}`)}</span>
                  </label>
                );
              })}
            </fieldset>
          </div>
          {lot ? (
            <div className={classes.fichier}>
              <Icon name="table_view" size={22} color="var(--fseg-primary)" />
              <div className={classes.fichierTexte}>
                <span className={classes.fichierNom}>{lot.nomFichier}</span>
                <span className={classes.fichierInfo}>
                  {t('e05.depot.lignes', { count: lot.lignes, n: formatNumber(lot.lignes) })}
                </span>
              </div>
              {peutImporter && (
                <Button
                  size="xs"
                  variant="default"
                  onClick={() => (lot.statut === 'ANALYSE' ? setConfirmerAbandon(true) : onLotChange(null))}
                >
                  {lot.statut === 'ANALYSE' ? t('e05.depot.changer') : t('e05.resume.nouveau')}
                </Button>
              )}
            </div>
          ) : (
            peutImporter && (
              <button
                type="button"
                className={classes.modele}
                disabled={typeCourant === 'NOTES_TD' && !matiereId}
                onClick={() => telecharger(() => telechargerModele(typeCourant, matiereId ?? undefined))}
              >
                <Icon name="download" size={18} />
                {t('e05.depot.modele')}
              </button>
            )
          )}
        </div>

        {!lot && !lotId && !peutImporter && <Banner tone="info">{t('e05.depot.lectureSeule')}</Banner>}
        {!lot && !lotId && peutImporter && (
          <>
            {typeCourant === 'NOTES_TD' && (
              <Select
                label={t('e05.depot.matiere')}
                placeholder={t('e05.depot.matiereChoisir')}
                description={t('e05.depot.matiereAide')}
                data={matieres}
                value={matiereId}
                onChange={setMatiereId}
                searchable
                withAsterisk
                maw={520}
              />
            )}
            <label
              className={`${classes.zone} ${survol ? classes.zoneActive : ''} ${depotBloque ? classes.zoneDisabled : ''}`}
              onDragOver={(e) => {
                e.preventDefault();
                setSurvol(true);
              }}
              onDragLeave={() => setSurvol(false)}
              onDrop={onDrop}
            >
              <input
                type="file"
                accept=".xlsx,.csv"
                aria-label={t('e05.depot.choisir')}
                disabled={depotBloque}
                onChange={(e) => {
                  choisirFichier(e.currentTarget.files?.[0]);
                  e.currentTarget.value = '';
                }}
              />
              <Icon name={deposer.isPending ? 'hourglass_top' : 'upload_file'} size={32} color="var(--fseg-primary)" />
              <span className={classes.zoneTitre}>
                {deposer.isPending ? t('e05.depot.analyse') : t('e05.depot.zone')}
              </span>
              <span className={classes.zoneAide}>
                {typeCourant === 'NOTES_TD' && !matiereId ? t('e05.depot.matiereAvant') : t('e05.depot.formats')}
              </span>
            </label>
            {erreurFichier && <span className={classes.erreurFichier}>{erreurFichier}</span>}
            <ModalError error={deposer.error} />
          </>
        )}
      </section>

      {lot && (
        <section className={classes.card} aria-labelledby="e05-etape-2">
          <h2 id="e05-etape-2" className={classes.cardTitle}>
            {t('e05.correspondance.titre')}
          </h2>
          {lot.entetes.length > 0 && (
            <div className={classes.mapping}>
              {lot.entetes.map((colonne, index) => (
                <div key={`${index}-${colonne}`} className={classes.mappingItem}>
                  <span className={classes.mappingColonne} title={colonne}>
                    {t('e05.correspondance.colonne', { colonne })}
                  </span>
                  <Select
                    size="xs"
                    aria-label={t('e05.correspondance.champPour', { colonne })}
                    data={optionsChamps}
                    value={lot.correspondance[String(index)] ?? IGNORER}
                    onChange={(v) => changerMapping(index, v)}
                    disabled={!peutImporter || lot.statut !== 'ANALYSE' || correspondance.isPending}
                    searchable
                  />
                </div>
              ))}
            </div>
          )}
          {correspondance.isPending && <span className={classes.note}>{t('e05.correspondance.enCours')}</span>}
          <ModalError error={correspondance.error} />
          {lot.manquants.length > 0 && (
            <Banner tone="warning">{t('e05.correspondance.manquants', { champs: lot.manquants.join(', ') })}</Banner>
          )}

          <div className={classes.filtres} role="group" aria-label={t('e05.apercu.filtres')}>
            {(
              [
                ['toutes', lot.lignes],
                ['acceptees', lot.acceptees],
                ['rejetees', lot.rejetees],
                ...(differences.length > 0 ? [['differences', differences.length]] : []),
              ] as [Filtre, number][]
            ).map(([cle, n]) => (
              <button
                key={cle}
                type="button"
                className={`${classes.filtre} ${filtre === cle ? classes.filtreActif : ''}`}
                aria-pressed={filtre === cle}
                onClick={() => setFiltre(cle)}
              >
                {t(`e05.apercu.${cle}`, { n: formatNumber(n) })}
              </button>
            ))}
          </div>

          {filtre === 'differences' ? (
            <div className={classes.tableWrap}>
              <table className={classes.table} aria-label={t('e05.apercu.differencesAria')}>
                <thead>
                  <tr>
                    <th scope="col">{t('e05.apercu.ligne')}</th>
                    <th scope="col">{t('e05.apercu.reference')}</th>
                    <th scope="col">{t('e05.apercu.champ')}</th>
                    <th scope="col">{t('e05.apercu.ancienne')}</th>
                    <th scope="col">{t('e05.apercu.nouvelle')}</th>
                  </tr>
                </thead>
                <tbody>
                  {differences.map((d) => (
                    <tr key={`${d.ligne}-${d.champ}`}>
                      <td className={classes.numero}>{d.ligne}</td>
                      <td className={classes.cle}>{d.reference}</td>
                      <td>{libelleChamp(d.champ)}</td>
                      <td className={classes.ancienne}>{valeurDifference(d.champ, d.ancienne)}</td>
                      <td>{valeurDifference(d.champ, d.nouvelle)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : lignesFiltrees.length === 0 ? (
            <span className={classes.note}>{t('e05.apercu.vide')}</span>
          ) : (
            <div className={classes.tableWrap}>
              <table className={classes.table} aria-label={t('e05.apercu.aria')}>
                <thead>
                  <tr>
                    <th scope="col">{t('e05.apercu.ligne')}</th>
                    {colonnesApercu.map((code) => (
                      <th key={code} scope="col">
                        {code === 'formation' ? t('e05.apercu.formation') : libelleChamp(code)}
                      </th>
                    ))}
                    <th scope="col">{t('e05.apercu.controle')}</th>
                    <th scope="col">{t('e05.apercu.motif')}</th>
                  </tr>
                </thead>
                <tbody>
                  {lignesFiltrees.map((ligne) => (
                    <tr
                      key={ligne.ligne}
                      className={ligne.statut === 'ACCEPTEE' ? classes.rowAcceptee : classes.rowRejetee}
                    >
                      <td className={classes.numero}>{ligne.ligne}</td>
                      {colonnesApercu.map((code, i) => (
                        <td key={code} className={i === 0 ? classes.cle : undefined}>
                          {code === 'statut'
                            ? libelleStatut(ligne.apercu.statutInscription)
                            : valeurApercu(ligne, code)}
                        </td>
                      ))}
                      <td>
                        <StatusBadge tone={ligne.statut === 'ACCEPTEE' ? 'success' : 'danger'}>
                          {ligne.statut === 'ACCEPTEE' ? t('e05.apercu.acceptee') : t('e05.apercu.rejetee')}
                        </StatusBadge>
                      </td>
                      <td className={ligne.motifs.length === 0 ? classes.sansMotif : classes.motif}>
                        {[...ligne.motifs, ...ligne.avertissements].join(' ; ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {lot && (
        <section className={classes.resume} aria-labelledby="e05-etape-3">
          <div className={classes.resumeTexte}>
            <h2 id="e05-etape-3" className={classes.cardTitle}>
              {t('e05.resume.titre')}
            </h2>
            <p className={classes.resumeChiffres}>
              {t('e05.resume.lignes', { count: lot.lignes, n: formatNumber(lot.lignes) })}{' '}
              <span className={classes.acceptees}>
                {t('e05.resume.acceptees', { count: lot.acceptees, n: formatNumber(lot.acceptees) })}
              </span>
              {', '}
              <span className={classes.rejetees}>
                {t('e05.resume.rejetees', { count: lot.rejetees, n: formatNumber(lot.rejetees) })}
              </span>
            </p>
          </div>
          <div className={classes.resumeActions}>
            {lot.statut === 'ANALYSE' && peutImporter && (
              <>
                <Checkbox
                  checked={verifie}
                  onChange={(e) => setVerifie(e.currentTarget.checked)}
                  label={t('e05.resume.verifie')}
                  disabled={etape === 2}
                />
                <Button variant="subtle" color="brick" onClick={() => setConfirmerAbandon(true)}>
                  {t('e05.resume.abandonner')}
                </Button>
              </>
            )}
            {lot.rejetees > 0 && (
              <Button
                variant="default"
                leftSection={<Icon name="download" size={18} />}
                onClick={() => telecharger(() => telechargerRejets(lot))}
              >
                {t('e05.resume.rapport')}
              </Button>
            )}
            {lot.statut === 'ANALYSE' && peutImporter && (
              <ActionDesactivee
                reason={raisonImport}
                leftSection={<Icon name="check_circle" size={18} />}
                loading={executer.isPending}
                onClick={importer}
              >
                {t('e05.resume.importer', { count: lot.acceptees, n: formatNumber(lot.acceptees) })}
              </ActionDesactivee>
            )}
          </div>
        </section>
      )}
      {lot && <ModalError error={executer.error} />}
      {lot?.statut === 'VALIDE' && (
        <Banner tone="success" title={t('e05.resume.termineTitre')} action={apresImport?.(lot)}>
          {t('e05.resume.termine', {
            count: lot.acceptees,
            n: formatNumber(lot.acceptees),
            date: formatDateTime(lot.valideLe),
          })}
        </Banner>
      )}
      {lot?.statut === 'ABANDONNE' && <Banner tone="info">{t('e05.resume.abandonne')}</Banner>}

      <ConfirmationSensible
        opened={confirmerAbandon}
        onClose={() => setConfirmerAbandon(false)}
        title={t('e05.abandon.titre')}
        consequences={t('e05.abandon.consequences')}
        confirmLabel={t('e05.abandon.confirmer')}
        confirmIcon="block"
        submitting={abandonner.isPending}
        error={abandonner.error}
        onConfirm={abandonnerLot}
      />
    </div>
  );
}

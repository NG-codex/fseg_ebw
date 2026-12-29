import type { EntreeCatalogue, FormatEdition } from '@fseg/contrats';
import { Button, SegmentedControl, Select, Stack, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { CaseDefinitif } from './CaseDefinitif';
import { ChampParametre } from './ChampParametre';
import { champStyles } from './champStyles';
import classes from './Editions.module.css';
import { CHOIX_LE_PLUS_PRECIS, type LangueEdition, type useFormulaireEdition } from './useFormulaireEdition';
import type { Option, TypeParametre } from './useOptionsEdition';
import type { Intention } from './useProductionEdition';

type Props = {
  document: EntreeCatalogue;
  formulaire: ReturnType<typeof useFormulaireEdition>;
  options: Partial<Record<TypeParametre, Option[]>>;
  /** Session that lists the épreuves when the document has no session parameter (not sent). */
  sessionAuxiliaire: { value: string | null; options: Option[]; onChange: (v: string | null) => void } | null;
  /** The account may produce documents (F-44 E); otherwise the buttons are hidden. */
  peutProduire: boolean;
  raisonDefinitif: string | null;
  enCours: boolean;
  intention: Intention;
  onProduire: (format: FormatEdition, intention: Intention) => void;
};

/** Centre column of É-17: parameters of the chosen document, language, final edition, PDF, print and Excel. */
export function ParametresEdition(props: Props) {
  const { t } = useTranslation();
  const { document, formulaire, sessionAuxiliaire } = props;
  const enCours = (i: Intention) => props.enCours && props.intention === i;
  return (
    <section className={classes.card} aria-labelledby="e17-parametres">
      <div className={classes.cardHeader}>
        <h2 id="e17-parametres" className={classes.cardTitle}>
          {t('e17.parametres.titre')}
        </h2>
        <span className={classes.badge}>{document.libelle}</span>
      </div>
      <div className={classes.form}>
        <div className={classes.fields}>
          {sessionAuxiliaire && (
            <Select
              label={t('e17.parametres.sessionEpreuves')}
              withAsterisk
              placeholder={t('e17.parametres.choisir')}
              data={sessionAuxiliaire.options}
              value={sessionAuxiliaire.value}
              onChange={sessionAuxiliaire.onChange}
              allowDeselect={false}
              styles={champStyles}
            />
          )}
          {document.parametres.map((p) => (
            <ChampParametre
              key={p.nom}
              parametre={p}
              value={formulaire.valeurs[p.nom]}
              options={props.options[p.type]}
              onChange={(v) => formulaire.changer(p.nom, v)}
              manquant={formulaire.manquants.includes(p.nom)}
            />
          ))}
          {CHOIX_LE_PLUS_PRECIS.has(document.type) && (
            <Text fz={13} c="var(--fseg-ink-secondary)">
              {t('e17.parametres.choixPrecis')}
            </Text>
          )}
          {document.languesPermises.length > 1 && (
            <Stack gap={4}>
              <Text component="span" fz={13} fw={600} lh="18px" id="e17-langue">
                {t('e17.langue.titre')}
              </Text>
              <SegmentedControl
                aria-labelledby="e17-langue"
                fullWidth
                size="xs"
                value={formulaire.langue}
                onChange={(v) => formulaire.setLangue(v as LangueEdition)}
                data={document.languesPermises.map((l) => ({ value: l, label: t(`e17.langue.${l}`) }))}
              />
            </Stack>
          )}
          {document.confidentiel && (
            <Text fz={13} c="var(--fseg-on-info-bg)">
              {t('e17.parametres.confidentiel')}
            </Text>
          )}
          {document.type === 'RELEVE_NOTES' && (
            <Text fz={13} c="var(--fseg-on-info-bg)">
              {t('e17.parametres.releveSolde')}
            </Text>
          )}
          {document.definitiveImposee ? (
            <Text fz={13} c="var(--fseg-ink-secondary)">
              {t('e17.definitif.impose')}
            </Text>
          ) : (
            document.definitivePermise && (
              <CaseDefinitif
                checked={formulaire.definitive}
                onChange={formulaire.setDefinitive}
                raison={props.raisonDefinitif}
              />
            )
          )}
        </div>
        {props.peutProduire && (
          <div className={classes.buttons}>
            {document.formats.includes('pdf') && (
              <>
                <Button
                  className={classes.boutonPrincipal}
                  leftSection={<Icon name="picture_as_pdf" size={20} />}
                  loading={enCours('apercu')}
                  disabled={props.enCours && !enCours('apercu')}
                  onClick={() => props.onProduire('pdf', 'apercu')}
                >
                  {t('e17.production.genererPdf')}
                </Button>
                <Button
                  variant="default"
                  leftSection={<Icon name="print" size={20} />}
                  loading={enCours('imprimer')}
                  disabled={props.enCours && !enCours('imprimer')}
                  onClick={() => props.onProduire('pdf', 'imprimer')}
                >
                  {t('commun.actions.imprimer')}
                </Button>
              </>
            )}
            {document.formats.includes('xlsx') && (
              <Button
                variant="default"
                leftSection={<Icon name="table_view" size={20} />}
                loading={enCours('enregistrer')}
                disabled={props.enCours && !enCours('enregistrer')}
                onClick={() => props.onProduire('xlsx', 'enregistrer')}
              >
                {t('e17.production.excel')}
              </Button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

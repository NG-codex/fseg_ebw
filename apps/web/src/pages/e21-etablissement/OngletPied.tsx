import { Checkbox, Radio, Select, SimpleGrid, Stack, Textarea } from '@mantine/core';
import type { UseFormReturnType } from '@mantine/form';
import { useTranslation } from 'react-i18next';
import classes from './Etablissement.module.css';
import { LignesTraduites } from './LignesTraduites';
import { TYPES_MENTIONS } from './typesDocuments';
import { deplacerLigne, retirerLigne, type ValeursEtablissement } from './valeursEtablissement';

type Props = { form: UseFormReturnType<ValeursEtablissement>; lectureSeule: boolean };
type Element = keyof ValeursEtablissement['elementsPied'];
const ELEMENTS: Element[] = ['pagination', 'dateEdition', 'referenceCalcul', 'versionEntete', 'empreinte'];

/** "Footer" tab (V04): common lines (0 to 3), layout, notice per document type, automatic elements and their position. */
export function OngletPied({ form, lectureSeule }: Props) {
  const { t } = useTranslation();
  const v = form.values;
  const erreur = (champ: string) => (form.errors[champ] ? t(String(form.errors[champ])) : undefined);
  return (
    <Stack gap="md">
      <section className={classes.carte}>
        <h2 className={classes.carteTitre}>{t('e21.pied.lignesTitre')}</h2>
        <p className={classes.aide}>{t('e21.pied.lignesAide')}</p>
        <LignesTraduites
          fr={v.lignesPiedFr}
          en={v.lignesPiedEn}
          min={0}
          max={3}
          lectureSeule={lectureSeule}
          langueSaisie={v.langueSaisie}
          erreur={erreur('lignesPiedFr') ?? erreur('lignesPiedEn')}
          onLigne={(i, langue, x) => form.setFieldValue(langue === 'fr' ? `lignesPiedFr.${i}` : `lignesPiedEn.${i}`, x)}
          onAjouter={() =>
            form.setValues({ lignesPiedFr: [...v.lignesPiedFr, ''], lignesPiedEn: [...v.lignesPiedEn, ''] })
          }
          onRetirer={(i) => {
            const r = retirerLigne(v.lignesPiedFr, v.lignesPiedEn, i);
            form.setValues({ lignesPiedFr: r.fr, lignesPiedEn: r.en });
          }}
          onDeplacer={(i, sens) => {
            const r = deplacerLigne(v.lignesPiedFr, v.lignesPiedEn, i, sens);
            form.setValues({ lignesPiedFr: r.fr, lignesPiedEn: r.en });
          }}
        />
        <p className={classes.sousTitre}>{t('e21.pied.disposition')}</p>
        <Radio.Group
          value={v.dispositionPied}
          onChange={(x) => form.setFieldValue('dispositionPied', x === 'CENTREE' ? 'CENTREE' : 'DEUX_COLONNES')}
        >
          <SimpleGrid cols={2} spacing="sm">
            {(['DEUX_COLONNES', 'CENTREE'] as const).map((d) => (
              <Radio.Card key={d} value={d} disabled={lectureSeule} className={classes.choix} radius="md">
                <span className={classes.choixSchema} data-disposition={d} aria-hidden="true">
                  <span />
                  <span />
                </span>
                <span className={classes.choixLibelle}>{t(`e21.pied.dispositions.${d}`)}</span>
              </Radio.Card>
            ))}
          </SimpleGrid>
        </Radio.Group>
      </section>

      <section className={classes.carteTableau}>
        <div className={classes.carteTableauTitre}>
          <h2 className={classes.carteTitre}>{t('e21.pied.mentionsTitre')}</h2>
          <p className={classes.aide}>{t('e21.pied.mentionsAide')}</p>
        </div>
        <div className={`${classes.tableauEntete} ${classes.mentionsGrille}`}>
          <span>{t('e21.pied.typeDocument')}</span>
          <span>{t('e21.pied.mentionFr')}</span>
          <span>{t('e21.pied.mentionEn')}</span>
        </div>
        {TYPES_MENTIONS.map((ty) => {
          const m = v.mentionsPiedParType[ty] ?? { fr: '', en: '' };
          const fixer = (langue: 'fr' | 'en', x: string) =>
            form.setFieldValue('mentionsPiedParType', { ...v.mentionsPiedParType, [ty]: { ...m, [langue]: x } });
          return (
            <div key={ty} className={`${classes.typeLigne} ${classes.mentionsGrille}`}>
              <span className={classes.typeNom}>{t(`e21.typesDocument.${ty}`)}</span>
              <Textarea
                aria-label={t('e21.pied.mentionFrDe', { type: t(`e21.typesDocument.${ty}`) })}
                placeholder={t('e21.pied.aucuneMention')}
                autosize
                minRows={1}
                readOnly={lectureSeule}
                value={m.fr}
                onChange={(e) => fixer('fr', e.currentTarget.value)}
                error={erreur(`mentionsPiedParType.${ty}.fr`)}
              />
              <Textarea
                aria-label={t('e21.pied.mentionEnDe', { type: t(`e21.typesDocument.${ty}`) })}
                placeholder={t('e21.pied.aucuneMentionEn')}
                autosize
                minRows={1}
                readOnly={lectureSeule}
                value={m.en}
                onChange={(e) => fixer('en', e.currentTarget.value)}
                error={erreur(`mentionsPiedParType.${ty}.en`)}
              />
            </div>
          );
        })}
      </section>

      <section className={classes.carte}>
        <h2 className={classes.carteTitre}>{t('e21.pied.elementsTitre')}</h2>
        <div className={classes.elementsListe}>
          {ELEMENTS.map((e) => (
            <div key={e} className={classes.elementLigne}>
              <Checkbox
                label={t(`e21.pied.elements.${e}`)}
                disabled={lectureSeule}
                checked={v.elementsPied[e].actif}
                onChange={(x) => form.setFieldValue(`elementsPied.${e}.actif`, x.currentTarget.checked)}
              />
              <Select
                aria-label={t('e21.pied.positionDe', { element: t(`e21.pied.elements.${e}`) })}
                size="xs"
                w={120}
                allowDeselect={false}
                disabled={lectureSeule}
                value={v.elementsPied[e].position}
                onChange={(x) =>
                  x && form.setFieldValue(`elementsPied.${e}.position`, x as 'GAUCHE' | 'CENTRE' | 'DROITE')
                }
                data={(['GAUCHE', 'CENTRE', 'DROITE'] as const).map((p) => ({
                  value: p,
                  label: t(`e21.pied.positions.${p}`),
                }))}
              />
            </div>
          ))}
        </div>
      </section>
    </Stack>
  );
}

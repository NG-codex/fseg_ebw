import { Radio, SegmentedControl, SimpleGrid, Stack, TextInput } from '@mantine/core';
import { DateInput } from '@mantine/dates';
import type { UseFormReturnType } from '@mantine/form';
import { useTranslation } from 'react-i18next';
import { Banner } from '../../components/Banner';
import { ChampTraduit } from './ChampTraduit';
import classes from './Etablissement.module.css';
import { LignesTraduites } from './LignesTraduites';
import { LogoDepot } from './LogoDepot';
import { aujourdhuiIso, deplacerLigne, retirerLigne, type ValeursEtablissement } from './valeursEtablissement';

type Props = { form: UseFormReturnType<ValeursEtablissement>; lectureSeule: boolean };

/** "Identity and header" tab (V04): input language, names, acronyms, header lines, layout, logos, contact line, effective date. */
export function OngletIdentite({ form, lectureSeule }: Props) {
  const { t } = useTranslation();
  const v = form.values;
  const erreur = (champ: string) => (form.errors[champ] ? t(String(form.errors[champ])) : undefined);
  const nom = (cle: 'nomUniversite' | 'nomFaculte') => (
    <ChampTraduit
      libelle={t(`e21.champs.${cle}`)}
      requis
      fr={v[`${cle}Fr`]}
      en={v[`${cle}En`]}
      onFr={(x) => form.setFieldValue(`${cle}Fr`, x)}
      onEn={(x) => form.setFieldValue(`${cle}En`, x)}
      erreurFr={erreur(`${cle}Fr`)}
      erreurEn={erreur(`${cle}En`)}
      lectureSeule={lectureSeule}
    />
  );

  return (
    <Stack gap="md">
      <Banner tone="info">{t('e21.identite.info')}</Banner>

      <section className={classes.carte}>
        <h2 className={classes.carteTitre}>{t('e21.identite.langueSaisie')}</h2>
        <SegmentedControl
          disabled={lectureSeule}
          value={v.langueSaisie}
          onChange={(x) => form.setFieldValue('langueSaisie', x === 'en' ? 'en' : 'fr')}
          data={[
            { value: 'fr', label: t('e21.identite.francais') },
            { value: 'en', label: t('e21.identite.anglais') },
          ]}
          w={260}
        />
        <p className={classes.aide}>{t('e21.identite.langueAide')}</p>
      </section>

      <section className={classes.carte}>
        <h2 className={classes.carteTitre}>{t('e21.identite.identite')}</h2>
        {nom('nomUniversite')}
        {nom('nomFaculte')}
        <SimpleGrid cols={2} spacing="sm">
          <TextInput
            label={t('e21.champs.sigleUniversite')}
            withAsterisk
            readOnly={lectureSeule}
            {...form.getInputProps('sigleUniversite')}
            error={erreur('sigleUniversite')}
          />
          <TextInput
            label={t('e21.champs.sigleFaculte')}
            withAsterisk
            readOnly={lectureSeule}
            {...form.getInputProps('sigleFaculte')}
            error={erreur('sigleFaculte')}
          />
        </SimpleGrid>
      </section>

      <section className={classes.carte}>
        <h2 className={classes.carteTitre}>{t('e21.identite.entete')}</h2>
        <p className={classes.aide}>{t('e21.identite.enteteAide')}</p>
        <LignesTraduites
          fr={v.lignesEnteteFr}
          en={v.lignesEnteteEn}
          min={1}
          max={8}
          lectureSeule={lectureSeule}
          langueSaisie={v.langueSaisie}
          erreur={erreur('lignesEnteteFr') ?? erreur('lignesEnteteEn')}
          onLigne={(i, langue, x) =>
            form.setFieldValue(langue === 'fr' ? `lignesEnteteFr.${i}` : `lignesEnteteEn.${i}`, x)
          }
          onAjouter={() =>
            form.setValues({ lignesEnteteFr: [...v.lignesEnteteFr, ''], lignesEnteteEn: [...v.lignesEnteteEn, ''] })
          }
          onRetirer={(i) => {
            const r = retirerLigne(v.lignesEnteteFr, v.lignesEnteteEn, i);
            form.setValues({ lignesEnteteFr: r.fr, lignesEnteteEn: r.en });
          }}
          onDeplacer={(i, sens) => {
            const r = deplacerLigne(v.lignesEnteteFr, v.lignesEnteteEn, i, sens);
            form.setValues({ lignesEnteteFr: r.fr, lignesEnteteEn: r.en });
          }}
        />
      </section>

      <section className={classes.carte}>
        <h2 className={classes.carteTitre}>{t('e21.identite.disposition')}</h2>
        <Radio.Group
          value={v.disposition}
          onChange={(x) => form.setFieldValue('disposition', x as ValeursEtablissement['disposition'])}
        >
          <SimpleGrid cols={2} spacing="sm">
            {(['TEXTE_LOGO_TEXTE', 'LOGO_TEXTE_LOGO'] as const).map((d) => (
              <Radio.Card key={d} value={d} disabled={lectureSeule} className={classes.choix} radius="md">
                <span className={classes.choixSchema} data-disposition={d} aria-hidden="true">
                  <span />
                  <span />
                  <span />
                </span>
                <span className={classes.choixLibelle}>{t(`e21.dispositions.${d}`)}</span>
              </Radio.Card>
            ))}
          </SimpleGrid>
        </Radio.Group>
        {v.disposition === 'TEXTE_LOGO_TEXTE' ? (
          <>
            <LogoDepot
              libelle={t('e21.logo.central')}
              valeur={v.logoCentre}
              onChange={(x) => form.setFieldValue('logoCentre', x)}
              lectureSeule={lectureSeule}
            />
            <LogoDepot
              libelle={t('e21.logo.centralSecond')}
              valeur={v.logoCentreSecond}
              onChange={(x) => form.setFieldValue('logoCentreSecond', x)}
              facultatif
              lectureSeule={lectureSeule}
            />
          </>
        ) : (
          <>
            <LogoDepot
              libelle={t('e21.logo.gauche')}
              valeur={v.logoGauche}
              onChange={(x) => form.setFieldValue('logoGauche', x)}
              lectureSeule={lectureSeule}
            />
            <LogoDepot
              libelle={t('e21.logo.droit')}
              valeur={v.logoDroit}
              onChange={(x) => form.setFieldValue('logoDroit', x)}
              lectureSeule={lectureSeule}
            />
          </>
        )}
        <TextInput
          label={t('e21.champs.coordonnees')}
          description={t('e21.identite.coordonneesAide')}
          readOnly={lectureSeule}
          {...form.getInputProps('coordonneesEntete')}
          error={erreur('coordonneesEntete')}
        />
        <DateInput
          label={t('e21.champs.dateEffet')}
          withAsterisk
          valueFormat="DD/MM/YYYY"
          minDate={aujourdhuiIso()}
          readOnly={lectureSeule}
          w={220}
          value={v.dateEffet}
          onChange={(x) => form.setFieldValue('dateEffet', x ?? aujourdhuiIso())}
          error={erreur('dateEffet')}
        />
      </section>
    </Stack>
  );
}

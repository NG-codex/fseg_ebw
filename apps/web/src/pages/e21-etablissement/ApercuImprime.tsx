import type { TypeDocument } from '@fseg/contrats';
import { Button, Group, Modal, Select, Stack } from '@mantine/core';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { saveFile } from '../../api/client';
import { useApercuDonnees, useApercuRendu, type SaisieEtablissement } from '../../api/etablissement';
import { Icon } from '../../components/Icon';
import { Loading } from '../../components/Loading';
import { ModalError } from '../../components/ModalError';
import classes from './Etablissement.module.css';
import { TYPES_MENTIONS, TYPES_SIGNATAIRES } from './typesDocuments';

const TYPES = [...new Set([...TYPES_SIGNATAIRES, ...TYPES_MENTIONS])];

type Props = {
  /** Reads the draft being entered when the window opens. */
  lireContenu: () => SaisieEtablissement;
  /** Document type shown first (the one of the open tab). */
  typeInitial: TypeDocument;
};

/**
 * É-21 printed preview: the sample page rendered by the server's edition engine from the draft being entered
 * (`POST /etablissement/apercu/rendu`, PNG, or PDF to download), with the data it prints for the chosen type
 * (`POST /etablissement/apercu`). The live preview beside the form stays drawn in the browser.
 */
export function ApercuImprime({ lireContenu, typeInitial }: Props) {
  const { t, i18n } = useTranslation();
  const [ouvert, setOuvert] = useState(false);
  const [type, setType] = useState<TypeDocument>(typeInitial);
  const [contenu, setContenu] = useState<SaisieEtablissement | null>(null);
  const [image, setImage] = useState<string | null>(null);
  const donnees = useApercuDonnees();
  const rendu = useApercuRendu();
  const pdf = useApercuRendu();
  const { mutate: lireDonnees } = donnees;
  const { mutate: rendre } = rendu;

  useEffect(() => {
    if (!contenu) return;
    lireDonnees({ typeDocument: type, contenu });
    rendre(
      { typeDocument: type, contenu, format: 'png' },
      { onSuccess: ({ blob }) => setImage(URL.createObjectURL(blob)) },
    );
  }, [contenu, type, lireDonnees, rendre]);
  useEffect(() => () => void (image && URL.revokeObjectURL(image)), [image]);

  const ouvrir = () => {
    setType(typeInitial);
    setImage(null);
    setContenu(lireContenu());
    setOuvert(true);
  };
  const fermer = () => {
    setOuvert(false);
    setContenu(null);
    setImage(null);
  };
  const telecharger = () =>
    contenu &&
    pdf.mutate(
      { typeDocument: type, contenu, format: 'pdf' },
      { onSuccess: ({ blob, name }) => saveFile(blob, name ?? `apercu-${type.toLowerCase()}.pdf`) },
    );

  const en = i18n.language === 'en';
  const d = donnees.data;
  const mention = d?.pied.mention ? (en ? d.pied.mention.en : d.pied.mention.fr) : '';

  return (
    <>
      <Button variant="light" color="forest" leftSection={<Icon name="print" size={18} />} onClick={ouvrir}>
        {t('e21.apercuImprime.bouton')}
      </Button>
      <Modal opened={ouvert} onClose={fermer} size="xl" title={t('e21.apercuImprime.titre')}>
        <Stack gap="sm">
          <Group justify="space-between" align="flex-end">
            <Select
              label={t('e21.apercu.pour')}
              size="xs"
              allowDeselect={false}
              value={type}
              onChange={(x) => {
                if (!x) return;
                setImage(null);
                setType(x as TypeDocument);
              }}
              data={TYPES.map((ty) => ({ value: ty, label: t(`e21.typesDocument.${ty}`) }))}
            />
            <Button
              variant="default"
              leftSection={<Icon name="picture_as_pdf" size={18} />}
              loading={pdf.isPending}
              onClick={telecharger}
            >
              {t('e21.apercuImprime.pdf')}
            </Button>
          </Group>
          <p className={classes.aide}>{t('e21.apercuImprime.aide')}</p>
          <ModalError error={rendu.error ?? donnees.error ?? pdf.error} />
          {rendu.isPending && <Loading />}
          {image && <img src={image} alt={t('e21.apercuImprime.image')} className={classes.pageImprimee} />}
          {d && (
            <dl className={classes.donneesImprimees}>
              <dt>{t('e21.apercuImprime.signataires')}</dt>
              <dd>
                {d.signataires.length
                  ? d.signataires
                      .map((s) => [en ? s.qualiteEn : s.qualite, s.nom].filter(Boolean).join(' : '))
                      .join(' · ')
                  : t('e21.apercuImprime.aucun')}
              </dd>
              <dt>{t('e21.apercuImprime.mention')}</dt>
              <dd>{mention || t('e21.pied.aucuneMention')}</dd>
              <dt>{t('e21.apercuImprime.elements')}</dt>
              <dd>
                {d.pied.elements.length
                  ? d.pied.elements
                      .map((e) => `${t(`e21.pied.elements.${e.element}`)} (${t(`e21.pied.positions.${e.position}`)})`)
                      .join(' · ')
                  : t('e21.apercuImprime.aucun')}
              </dd>
            </dl>
          )}
        </Stack>
      </Modal>
    </>
  );
}

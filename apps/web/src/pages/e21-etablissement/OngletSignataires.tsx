import type { Signataire, TypeDocument } from '@fseg/contrats';
import { ActionIcon, Button, Group, Stack, TextInput, Tooltip } from '@mantine/core';
import type { UseFormReturnType } from '@mantine/form';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import classes from './Etablissement.module.css';
import { TYPES_SIGNATAIRES } from './typesDocuments';
import type { ValeursEtablissement } from './valeursEtablissement';

type Props = {
  form: UseFormReturnType<ValeursEtablissement>;
  lectureSeule: boolean;
  type: TypeDocument;
  onType: (type: TypeDocument) => void;
};

const MAX = 6;

/** "Signatories" tab (V05): ordered list (quality*, name) for each minute and transcript; the open type drives the preview. */
export function OngletSignataires({ form, lectureSeule, type, onType }: Props) {
  const { t } = useTranslation();
  const liste = (ty: TypeDocument): Signataire[] => form.values.signataires[ty] ?? [];
  const fixer = (ty: TypeDocument, l: Signataire[]) =>
    form.setFieldValue('signataires', { ...form.values.signataires, [ty]: l });
  const erreur = (ty: TypeDocument, i: number, champ: string) => {
    const e = form.errors[`signataires.${ty}.${i}.${champ}`];
    return e ? t(String(e)) : undefined;
  };

  return (
    <section className={classes.carteTableau}>
      <div className={classes.tableauEntete}>
        <span>{t('e21.signataires.type')}</span>
        <span>{t('e21.signataires.ordre')}</span>
        <span className={classes.droite}>{t('e21.signataires.action')}</span>
      </div>
      {TYPES_SIGNATAIRES.map((ty) => {
        const l = liste(ty);
        const ouvert = ty === type;
        return (
          <div key={ty} className={ouvert ? classes.typeOuvert : classes.type}>
            <div className={classes.typeLigne}>
              <span className={classes.typeNom}>{t(`e21.typesDocument.${ty}`)}</span>
              <span className={classes.resume}>
                {l.length ? l.map((s, i) => `${i + 1}. ${s.qualite}`).join(' · ') : t('e21.signataires.aucun')}
              </span>
              <span className={classes.droite}>
                {ouvert ? (
                  <StatusBadge tone="primary">
                    {t(lectureSeule ? 'e21.signataires.apercu' : 'e21.signataires.enEdition')}
                  </StatusBadge>
                ) : (
                  <Button size="xs" variant="default" onClick={() => onType(ty)}>
                    {t(lectureSeule ? 'commun.actions.consulter' : 'commun.actions.modifier')}
                  </Button>
                )}
              </span>
            </div>
            {ouvert && (
              <Stack gap="xs" className={classes.signatairesEdition}>
                {l.map((s, i) => (
                  <div key={i} className={classes.signataireLigne}>
                    <span className={classes.rang}>{i + 1}.</span>
                    <TextInput
                      aria-label={t('e21.signataires.qualite', { numero: i + 1 })}
                      placeholder={t('e21.signataires.qualitePlaceholder')}
                      withAsterisk
                      readOnly={lectureSeule}
                      value={s.qualite}
                      onChange={(e) =>
                        fixer(
                          ty,
                          l.map((x, j) => (j === i ? { ...x, qualite: e.currentTarget.value } : x)),
                        )
                      }
                      error={erreur(ty, i, 'qualite')}
                    />
                    <TextInput
                      aria-label={t('e21.signataires.qualiteEn', { numero: i + 1 })}
                      placeholder={t('e21.signataires.qualiteEnPlaceholder')}
                      readOnly={lectureSeule}
                      value={s.qualiteEn}
                      onChange={(e) =>
                        fixer(
                          ty,
                          l.map((x, j) => (j === i ? { ...x, qualiteEn: e.currentTarget.value } : x)),
                        )
                      }
                      error={erreur(ty, i, 'qualiteEn')}
                    />
                    <TextInput
                      aria-label={t('e21.signataires.nom', { numero: i + 1 })}
                      placeholder={t('e21.signataires.nomPlaceholder')}
                      readOnly={lectureSeule}
                      value={s.nom ?? ''}
                      onChange={(e) => {
                        const nom = e.currentTarget.value;
                        fixer(
                          ty,
                          l.map((x, j) => (j === i ? { ...x, nom: nom || null } : x)),
                        );
                      }}
                      error={erreur(ty, i, 'nom')}
                    />
                    {!lectureSeule && (
                      <Group gap={4} wrap="nowrap">
                        <Tooltip label={t('e21.lignes.monter')}>
                          <ActionIcon
                            variant="default"
                            disabled={i === 0}
                            aria-label={t('e21.lignes.monter')}
                            onClick={() =>
                              fixer(
                                ty,
                                l.map((x, j) => (j === i - 1 ? l[i]! : j === i ? l[i - 1]! : x)),
                              )
                            }
                          >
                            <Icon name="arrow_upward" size={16} />
                          </ActionIcon>
                        </Tooltip>
                        <Tooltip label={t('e21.lignes.descendre')}>
                          <ActionIcon
                            variant="default"
                            disabled={i === l.length - 1}
                            aria-label={t('e21.lignes.descendre')}
                            onClick={() =>
                              fixer(
                                ty,
                                l.map((x, j) => (j === i + 1 ? l[i]! : j === i ? l[i + 1]! : x)),
                              )
                            }
                          >
                            <Icon name="arrow_downward" size={16} />
                          </ActionIcon>
                        </Tooltip>
                        <Button
                          size="xs"
                          variant="default"
                          color="brick"
                          leftSection={<Icon name="delete" size={16} />}
                          onClick={() =>
                            fixer(
                              ty,
                              l.filter((_, j) => j !== i),
                            )
                          }
                        >
                          {t('commun.actions.supprimer')}
                        </Button>
                      </Group>
                    )}
                  </div>
                ))}
                {!lectureSeule && (
                  <Button
                    size="xs"
                    variant="default"
                    leftSection={<Icon name="add" size={16} />}
                    disabled={l.length >= MAX}
                    onClick={() => fixer(ty, [...l, { qualite: '', qualiteEn: '', nom: null }])}
                    style={{ alignSelf: 'flex-start' }}
                  >
                    {t('e21.signataires.ajouter')}
                  </Button>
                )}
              </Stack>
            )}
          </div>
        );
      })}
    </section>
  );
}

import { Button, Group } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { EmptyState } from '../../components/EmptyState';
import { Icon } from '../../components/Icon';
import { useDroits } from '../../droits/useDroits';
import classes from './PageInscriptions.module.css';

/** No student chosen yet (rule 6): what to do, and the other screens of the section (É-08, É-25). */
export function AucuneSelection() {
  const { t } = useTranslation();
  const { can } = useDroits();
  return (
    <section className={classes.tableCard}>
      <EmptyState
        icon="person_search"
        title={t('e07.vide.titre')}
        text={t('e07.vide.texte')}
        action={
          <Group gap="sm" mt="xs">
            {can('F-15') && (
              <Button
                variant="default"
                leftSection={<Icon name="how_to_reg" size={18} />}
                component={Link}
                to="/inscriptions/autorisations"
              >
                {t('e07.liens.autorisations')}
              </Button>
            )}
            {can('F-61') && (
              <Button
                variant="default"
                leftSection={<Icon name="schedule" size={18} />}
                component={Link}
                to="/inscriptions/moratoires"
              >
                {t('e07.liens.moratoires')}
              </Button>
            )}
          </Group>
        }
      />
    </section>
  );
}

import { Accordion, List, Text } from '@mantine/core';
import { useTranslation } from 'react-i18next';

const ETAPES = ['emarges', 'enTetes', 'notes', 'controle', 'renvoi', 'levee'] as const;

/** Help: the circuit of an exam between the header operator, the marks operator and the exams officer (RG-59, RG-60). */
export function SchemaCircuit() {
  const { t } = useTranslation();
  return (
    <Accordion variant="contained" mb="md">
      <Accordion.Item value="circuit">
        <Accordion.Control>{t('schemaCircuit.titre')}</Accordion.Control>
        <Accordion.Panel>
          <List type="ordered" spacing="xs">
            {ETAPES.map((e) => (
              <List.Item key={e}>{t(`schemaCircuit.etapes.${e}`)}</List.Item>
            ))}
          </List>
          <Text size="sm" c="dimmed" mt="sm">
            {t('schemaCircuit.notifications')}
          </Text>
        </Accordion.Panel>
      </Accordion.Item>
    </Accordion>
  );
}

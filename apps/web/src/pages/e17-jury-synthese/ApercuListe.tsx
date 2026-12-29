import type { LigneListeJury, ListeJuryVue } from '@fseg/contrats';
import { Alert, Stack, Table, Text, Title } from '@mantine/core';
import { useTranslation } from 'react-i18next';
import { formatNote } from './formats';

/** Preview of a list as it is recorded (snapshot of the engine results): no grade letter, no average on 4. */
export function ApercuListe({ liste }: { liste: ListeJuryVue }) {
  const { t, i18n } = useTranslation();
  const anglais = i18n.language.startsWith('en');
  const tableau = (lignes: LigneListeJury[]) => (
    <Table striped withTableBorder>
      <Table.Thead>
        <Table.Tr>
          <Table.Th>{t('editions.colonnes.numero')}</Table.Th>
          <Table.Th>{t('editions.colonnes.nomsPrenoms')}</Table.Th>
          <Table.Th>{t('editions.colonnes.matricule')}</Table.Th>
          <Table.Th>{t('editions.jury.colonnes.pourcentage')}</Table.Th>
          <Table.Th>{t('editions.jury.colonnes.moyenne')}</Table.Th>
          <Table.Th>{t('editions.colonnes.mention')}</Table.Th>
        </Table.Tr>
      </Table.Thead>
      <Table.Tbody>
        {lignes.map((l) => (
          <Table.Tr key={l.etudiantId}>
            <Table.Td>{l.rang}</Table.Td>
            <Table.Td>{l.nomsPrenoms}</Table.Td>
            <Table.Td>{l.matricule}</Table.Td>
            <Table.Td>{formatNote(l.pourcentage, i18n.language)}</Table.Td>
            <Table.Td>{formatNote(l.moyenne, i18n.language)}</Table.Td>
            <Table.Td>{(anglais ? (l.mentionEn ?? l.mention) : l.mention) ?? ''}</Table.Td>
          </Table.Tr>
        ))}
      </Table.Tbody>
    </Table>
  );
  return (
    <Stack gap="xs">
      <Title order={4}>
        {t(`editions.jury.natures.${liste.nature}`)} ({liste.numero})
      </Title>
      {liste.motif && (
        <Text size="sm">
          {t('jurys.liste.motif')} : {liste.motif}
        </Text>
      )}
      {liste.resultatsRetenus > 0 && (
        <Text size="sm" c="dimmed">
          {t('jurys.liste.retenus', { n: liste.resultatsRetenus })}
        </Text>
      )}
      {liste.acquisEnAttente.length > 0 && (
        <Alert color="yellow" variant="light">
          {t('jurys.liste.acquisEnAttente', {
            n: liste.acquisEnAttente.length,
            matricules: liste.acquisEnAttente.join(', '),
          })}
        </Alert>
      )}
      {tableau(liste.lignes)}
      {liste.retraits.length > 0 && (
        <>
          <Title order={5}>{t('jurys.liste.retraits')}</Title>
          {tableau(liste.retraits)}
        </>
      )}
      {liste.signee && (
        <Text size="xs" c="dimmed">
          {t('jurys.liste.figee', {
            date: new Intl.DateTimeFormat('fr-FR').format(new Date(liste.signee.le)),
            nom: liste.signee.par,
            empreinte: liste.signee.empreinte.slice(0, 16),
          })}
        </Text>
      )}
    </Stack>
  );
}

import type { EntreeCatalogue, FormatEdition } from '@fseg/contrats';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useDroits } from '../../droits/useDroits';
import { useLibelleSession } from '../e13-suivi-session/useLibelleSession';
import { ApercuEdition } from './ApercuEdition';
import { raisonDefinitifImpossible } from './definitif';
import { ParametresEdition } from './ParametresEdition';
import { useFormulaireEdition } from './useFormulaireEdition';
import { useOptionsEdition, type ValeursEdition } from './useOptionsEdition';
import { useProductionEdition, type Intention } from './useProductionEdition';

type Props = { document: EntreeCatalogue; initiales: ValeursEdition };

/**
 * Parameters and preview of the chosen document (two cells of the É-17 grid). Keyed by document type: choosing
 * another document starts from fresh parameters and an empty preview.
 */
export function EditionDocument({ document, initiales }: Props) {
  const { t } = useTranslation();
  const { can } = useDroits();
  const libelle = useLibelleSession();
  const formulaire = useFormulaireEdition(document, initiales);
  const avecSessionAuxiliaire =
    document.parametres.some((p) => p.type === 'epreuve') && !document.parametres.some((p) => p.type === 'session');
  const [sessionAuxiliaire, setSessionAuxiliaire] = useState<string | null>(initiales.session ?? null);
  const { options, sessions, session } = useOptionsEdition(document, formulaire.valeurs, sessionAuxiliaire);
  const production = useProductionEdition(t('e17.production.terminee', { document: document.libelle }));

  const produire = (format: FormatEdition, intention: Intention) => {
    const demande = formulaire.demande(format);
    if (demande) production.produire(demande, intention);
  };

  const choisirSession = (id: string | null) => {
    setSessionAuxiliaire(id);
    for (const p of document.parametres) if (p.type === 'epreuve') formulaire.changer(p.nom, null);
  };

  return (
    <>
      <ParametresEdition
        document={document}
        formulaire={formulaire}
        options={options}
        sessionAuxiliaire={
          avecSessionAuxiliaire
            ? {
                value: sessionAuxiliaire,
                options: sessions.map((s) => ({ value: s.id, label: libelle.court(s) })),
                onChange: choisirSession,
              }
            : null
        }
        peutProduire={can('F-44', 'E')}
        raisonDefinitif={document.groupe === 'PV' ? raisonDefinitifImpossible(t, session?.etat) : null}
        enCours={production.enCours}
        intention={production.intention}
        onProduire={produire}
      />
      <ApercuEdition
        libelle={document.libelle}
        enCours={production.enCours}
        pourcentage={production.pourcentage}
        fichier={production.fichier}
        echec={production.echec}
        erreur={production.erreur}
      />
    </>
  );
}

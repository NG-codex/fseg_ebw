import { Collapse } from '@mantine/core';
import { useContext, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Icon } from '../../components/Icon';
import { StatusBadge } from '../../components/StatusBadge';
import classes from './e04.module.css';
import { LectureSeuleSection } from './lectureSeuleSection';

type Props = {
  numero: number;
  titre: string;
  /** Short summary on the right of the title ("Présence /8 · CC /12"). */
  resume?: ReactNode;
  /** Questions still open for the parameters of the section (PROVISOIRE rules), shown as « À confirmer (Qx) ». */
  questions?: string[];
  ouverteParDefaut?: boolean;
  children: ReactNode;
};

/** Collapsible section of the rule-set form (V09): number, title, summary, « to be confirmed » badge. */
export function SectionRegles({ numero, titre, resume, questions = [], ouverteParDefaut = true, children }: Props) {
  const { t } = useTranslation();
  const [ouverte, setOuverte] = useState(ouverteParDefaut);
  const lectureSeule = useContext(LectureSeuleSection);
  return (
    <section className={classes.section} aria-label={titre}>
      <button
        type="button"
        className={classes.sectionEntete}
        aria-expanded={ouverte}
        onClick={() => setOuverte((o) => !o)}
      >
        <span className={classes.sectionTitre}>
          <Icon name={ouverte ? 'expand_more' : 'chevron_right'} size={20} />
          {`${numero}. ${titre}`}
        </span>
        <span className={classes.sectionResume}>
          {resume}
          {questions.length > 0 && (
            <StatusBadge tone="warning">{t('e04.aConfirmer', { questions: questions.join(', ') })}</StatusBadge>
          )}
        </span>
      </button>
      <Collapse in={ouverte}>
        <div className={classes.sectionCorps}>
          <fieldset disabled={lectureSeule} style={{ border: 0, padding: 0, margin: 0, minWidth: 0 }}>
            {children}
          </fieldset>
        </div>
      </Collapse>
    </section>
  );
}

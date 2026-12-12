import type { Enseignant } from '@fseg/contrats';
import { useEffect, useState } from 'react';
import { EnseignantDetail } from './EnseignantDetail';
import { EnseignantFormulaire } from './EnseignantFormulaire';

type Props = {
  /** Teacher shown, or null for a new teacher. */
  enseignant: Enseignant | null;
  /** Every teacher, for the duplicate check and the grade and department suggestions. */
  enseignants: Enseignant[];
  opened: boolean;
  onClose: () => void;
  onSaved: (id: string) => void;
  /** Opens another teacher (link of the duplicate warning). */
  onVoir: (id: string) => void;
};

/** Teacher modal (rule 9, `lg`): detail and load (V10); "Edit" turns the same modal into the form (V48). */
export function EnseignantFenetre({ enseignant, enseignants, opened, onClose, onSaved, onVoir }: Props) {
  const [editing, setEditing] = useState(false);
  useEffect(() => {
    if (opened) setEditing(false);
  }, [opened, enseignant?.id]);

  if (enseignant === null || editing)
    return (
      <EnseignantFormulaire
        enseignant={enseignant}
        enseignants={enseignants}
        opened={opened}
        onClose={enseignant ? () => setEditing(false) : onClose}
        onSaved={(id) => {
          onSaved(id);
          if (enseignant) setEditing(false);
          else onClose();
        }}
        onVoir={onVoir}
      />
    );
  return (
    <EnseignantDetail enseignant={enseignant} opened={opened} onClose={onClose} onModifier={() => setEditing(true)} />
  );
}

/** Course codes in monospace, or a dash when there is none (list by level, É-22). */
export function CodesMatieres({ codes }: { codes: string[] }) {
  return <span className="fseg-code">{codes.length ? codes.join(', ') : '-'}</span>;
}

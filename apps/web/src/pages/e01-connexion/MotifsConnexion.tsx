import classes from './Connexion.module.css';

/** Faint laurel branch: a curved stem with pairs of leaves. */
function brancheLaurier(transform: string) {
  const feuilles = Array.from({ length: 8 }, (_, i) => ({ x: -0.32 * i * i, y: -30 * i }));
  return (
    <g key={transform} transform={transform}>
      <path d="M0,0 C4,-80 -6,-160 -22,-230" fill="none" stroke="currentColor" strokeWidth="3" />
      {feuilles.map(({ x, y }) => (
        <g key={y}>
          <ellipse cx={x - 14} cy={y - 4} rx="9" ry="26" transform={`rotate(-38 ${x - 14} ${y - 4})`} />
          <ellipse cx={x + 13} cy={y - 16} rx="9" ry="26" transform={`rotate(38 ${x + 13} ${y - 16})`} />
        </g>
      ))}
    </g>
  );
}

/**
 * Dot grids and laurel watermarks of the sign-in screen (mockup V01), drawn in the frame of the content so that
 * they keep their place beside the texts and the card; hidden from assistive technologies.
 */
export function MotifsConnexion() {
  return (
    <svg className={classes.motifs} viewBox="0 0 1672 941" aria-hidden="true" focusable="false">
      <defs>
        <pattern id="fc-points" width="22" height="22" patternUnits="userSpaceOnUse">
          <circle cx="4" cy="4" r="2.2" fill="#6f9a80" />
        </pattern>
        <linearGradient id="fc-fondu" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.9" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.1" />
        </linearGradient>
        <mask id="fc-masque-points">
          <rect width="1672" height="941" fill="url(#fc-fondu)" />
        </mask>
      </defs>
      <g fill="#2e7d32" color="#2e7d32" opacity="0.06">
        {brancheLaurier('translate(1630 690) scale(1.7) rotate(-12)')}
        {brancheLaurier('translate(360 790) scale(1.5) rotate(24)')}
        {brancheLaurier('translate(70 470) scale(0.9) rotate(-20)')}
      </g>
      <g mask="url(#fc-masque-points)" opacity="0.55">
        <rect x="46" y="224" width="110" height="88" fill="url(#fc-points)" />
        <rect x="1544" y="94" width="132" height="154" fill="url(#fc-points)" />
        <rect x="768" y="684" width="110" height="220" fill="url(#fc-points)" />
      </g>
    </svg>
  );
}

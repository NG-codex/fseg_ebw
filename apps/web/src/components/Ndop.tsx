import { useId, type ReactElement } from 'react';
import classes from './Ndop.module.css';

/*
 * Patterns of the ndop, the royal cloth of the Cameroon Grassfields: strips of cotton sewn side by side, each strip
 * repeating its own motif (concentric circles, spider, diamonds, zigzags, checker), with a gold selvedge every five
 * strips. Drawn here, no image to download.
 */
type Motif = 'cercles' | 'araignee' | 'losanges' | 'zigzags' | 'damier' | 'lisiere';

const losange = (h: number) => `36,${36 - h} ${36 + h},36 36,${36 + h} ${36 - h},36`;
const PATTES: [number, number][][] = [
  [
    [42, 33],
    [52, 26],
    [60, 30],
  ],
  [
    [43, 37],
    [55, 35],
    [63, 41],
  ],
  [
    [43, 41],
    [54, 46],
    [60, 55],
  ],
  [
    [41, 45],
    [48, 54],
    [50, 63],
  ],
];
const points = (pts: [number, number][], miroir = false) =>
  pts.map(([x, y]) => `${miroir ? 72 - x : x},${y}`).join(' ');
const ZIGZAG = [0, 12, 24, 36, 48, 60, 72];

const MOTIFS: Record<Motif, ReactElement> = {
  cercles: (
    <>
      <circle cx="36" cy="36" r="27" className={classes.trait} />
      <circle cx="36" cy="36" r="18" className={classes.trait} />
      <circle cx="36" cy="36" r="9" className={classes.trait} />
      <circle cx="36" cy="36" r="3" className={classes.plein} />
    </>
  ),
  araignee: (
    <>
      <ellipse cx="36" cy="38" rx="7" ry="9" className={classes.trait} />
      <circle cx="36" cy="25" r="4" className={classes.trait} />
      {PATTES.map((p, i) => (
        <g key={i}>
          <polyline points={points(p)} className={classes.trait} />
          <polyline points={points(p, true)} className={classes.trait} />
        </g>
      ))}
    </>
  ),
  losanges: (
    <>
      {[28, 19, 10].map((h) => (
        <polygon key={h} points={losange(h)} className={classes.traitOr} />
      ))}
      <circle cx="36" cy="36" r="3" className={classes.pleinOr} />
    </>
  ),
  zigzags: (
    <>
      {[18, 36, 54].map((y) => (
        <polyline
          key={y}
          points={ZIGZAG.map((x, k) => `${x},${y + (k % 2 ? 6 : -6)}`).join(' ')}
          className={classes.trait}
        />
      ))}
    </>
  ),
  damier: (
    <>
      {[0, 1, 2, 3].flatMap((i) =>
        [0, 1, 2, 3].map((j) =>
          (i + j) % 2 ? (
            <circle key={`${i}${j}`} cx={i * 18 + 9} cy={j * 18 + 9} r="2.6" className={classes.plein} />
          ) : (
            <rect key={`${i}${j}`} x={i * 18 + 3} y={j * 18 + 3} width="12" height="12" className={classes.pale} />
          ),
        ),
      )}
    </>
  ),
  lisiere: (
    <>
      <polygon points="40,0 40,24 18,12" className={classes.pleinOr} />
      <circle cx="8" cy="12" r="2.4" className={classes.pleinOr} />
    </>
  ),
};

const ORDRE: Motif[] = ['cercles', 'araignee', 'losanges', 'zigzags', 'damier', 'lisiere'];
const LARGEUR_MAX = 2600;

/** Strips side by side, wide enough for the largest screens: motif, left edge, width. */
const BANDES = (() => {
  const bandes: { motif: Motif; x: number; largeur: number }[] = [];
  for (let x = 0, k = 0; x < LARGEUR_MAX; k += 1) {
    const motif = ORDRE[k % ORDRE.length]!;
    const largeur = motif === 'lisiere' ? 40 : 72;
    bandes.push({ motif, x, largeur });
    x += largeur;
  }
  return bandes;
})();

/** Ndop strips (decorative): fills its parent, which places and fades it. */
export function Ndop({ className }: { className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={[classes.ndop, className].filter(Boolean).join(' ')} aria-hidden="true" focusable="false">
      <defs>
        {BANDES.map((b, k) => (
          <pattern
            key={k}
            id={`${id}-${k}`}
            width={b.largeur}
            height={b.motif === 'lisiere' ? 24 : 72}
            patternUnits="userSpaceOnUse"
            patternTransform={`translate(${b.x},0)`}
          >
            {MOTIFS[b.motif]}
          </pattern>
        ))}
      </defs>
      {BANDES.map((b, k) => (
        <rect key={k} x={b.x} y="0" width={b.largeur} height="100%" fill={`url(#${id}-${k})`} />
      ))}
      {BANDES.slice(1).map((b, k) => (
        <line key={k} x1={b.x} y1="0" x2={b.x} y2="100%" className={classes.couture} />
      ))}
    </svg>
  );
}

import classes from './Connexion.module.css';

/** Gold thread gradient; one per drawing, since an identifier must be unique in the page. */
const or = (id: string) => (
  <linearGradient id={id} x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stopColor="#b8901c" />
    <stop offset="0.5" stopColor="#f2d36b" />
    <stop offset="1" stopColor="#c9a227" />
  </linearGradient>
);

/**
 * Background of the sign-in screen (mockup V01, coordinates of its 1672 × 941 drawing), fixed to the edges of the
 * window whatever its proportions: green and gold swirl in the top left corner, green waves edged with gold
 * threads along the bottom. Drawn here, with no image file and nothing loaded from the Internet; hidden from
 * assistive technologies. The dots and laurels that go with the content are drawn by MotifsConnexion.
 */
export function FondConnexion() {
  return (
    <>
      <svg className={classes.coin} viewBox="0 0 400 275" aria-hidden="true" focusable="false">
        <defs>
          {or('fc-coin-or')}
          <linearGradient id="fc-coin-fonce" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#00321a" />
            <stop offset="1" stopColor="#0a5a26" />
          </linearGradient>
          <linearGradient id="fc-coin-moyen" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#1f6e2a" />
            <stop offset="1" stopColor="#3c8f3a" />
          </linearGradient>
        </defs>
        <path
          d="M300,0 L392,0 C300,32 196,90 118,156 C92,178 70,196 50,206 C118,124 216,48 300,0 Z"
          fill="url(#fc-coin-moyen)"
        />
        <path d="M0,0 L302,0 C220,46 120,122 52,200 C32,224 14,248 0,270 Z" fill="url(#fc-coin-fonce)" />
        <path
          d="M306,0 C224,46 124,122 54,200 C40,216 28,230 16,246"
          fill="none"
          stroke="url(#fc-coin-or)"
          strokeWidth="4"
        />
      </svg>

      <svg
        className={classes.bas}
        viewBox="0 520 1672 421"
        preserveAspectRatio="none"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          {or('fc-bas-or')}
          <linearGradient id="fc-bas-fonce" x1="0" y1="0" x2="1" y2="0.2">
            <stop offset="0" stopColor="#00321a" />
            <stop offset="1" stopColor="#0a5a26" />
          </linearGradient>
          <linearGradient id="fc-bas-moyen" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0" stopColor="#1f6e2a" />
            <stop offset="1" stopColor="#3c8f3a" />
          </linearGradient>
          <linearGradient id="fc-bas-clair" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#5db55a" />
            <stop offset="1" stopColor="#2f8a3a" />
          </linearGradient>
        </defs>
        {/* Soft sage swirl behind the greens and a light sweep across the centre. */}
        <path d="M0,540 C260,520 560,660 800,941 L0,941 Z" fill="#dfe7e2" opacity="0.75" />
        <path d="M520,941 C640,720 900,600 1672,560 L1672,941 Z" fill="#ffffff" opacity="0.55" />
        {/* Left: light green band, dark green wave edged with a gold thread. */}
        <path d="M0,602 C140,622 250,700 350,792 C410,846 460,890 520,941 L0,941 Z" fill="url(#fc-bas-clair)" />
        <path d="M0,678 C82,688 162,720 238,770 C350,818 600,904 880,941 L0,941 Z" fill="url(#fc-bas-fonce)" />
        <path
          d="M0,755 C180,760 330,800 470,855 C600,905 720,930 880,941"
          fill="none"
          stroke="url(#fc-bas-or)"
          strokeWidth="3.5"
          vectorEffect="non-scaling-stroke"
        />
        {/* Right: mid green band, dark green wave edged with a gold thread. */}
        <path d="M740,941 C1080,904 1400,806 1672,688 L1672,941 Z" fill="url(#fc-bas-moyen)" />
        <path d="M880,941 C1190,918 1450,860 1672,774 L1672,941 Z" fill="url(#fc-bas-fonce)" />
        <path
          d="M820,941 C1150,910 1420,846 1672,760"
          fill="none"
          stroke="url(#fc-bas-or)"
          strokeWidth="3.5"
          vectorEffect="non-scaling-stroke"
        />
        <path d="M0,941 L0,928 C520,940 1120,940 1672,918 L1672,941 Z" fill="#00381b" />
      </svg>
    </>
  );
}

import { createTheme, type CSSVariablesResolver, type MantineColorsTuple } from '@mantine/core';

/**
 * Application theme: tokens of the Stitch design system (docs/maquettes/stitch/design-system-stitch.md), used by
 * the common screen frame (docs/ecrans/_gabarit-et-composants.md). No colour is written anywhere else:
 * components use the Mantine colours below or the `--fseg-*` CSS variables.
 */

// UEB forest green: 7 = primary #1A4A2E, 8 = hover #143B24, 5 = active menu entry #25633E, 0 = primary-container.
const forest: MantineColorsTuple = [
  '#E9F2EC',
  '#CFE3D6',
  '#A9CDB6',
  '#7EA68C',
  '#4F8463',
  '#25633E',
  '#1F5636',
  '#1A4A2E',
  '#143B24',
  '#0D2A19',
];
// UEB gold: 5 = accent rule #C9A227, 0 = warning background, 8 = warning text #6E560B.
const gold: MantineColorsTuple = [
  '#FBF6E6',
  '#F5EBC4',
  '#EEDC97',
  '#E5CB66',
  '#D9B840',
  '#C9A227',
  '#A88720',
  '#866B19',
  '#6E560B',
  '#4A3A08',
];
// Brick red: 5 = danger #A33A2B, 0 = background #FBECE9, 7 = text #7D281C.
const brick: MantineColorsTuple = [
  '#FBECE9',
  '#F5D3CD',
  '#EBAEA4',
  '#DE8576',
  '#CF5E4C',
  '#A33A2B',
  '#8E3225',
  '#7D281C',
  '#5E1E15',
  '#40140E',
];
// Grey: 0 = surface #F7F7F7, 1 = surface-muted #EFEFEF, 2 = border-subtle #EDEDEC, 3 = border-hairline #E0E2E0,
// 6 = ink-secondary #595959, 9 = on-surface #1A1A1A.
const grey: MantineColorsTuple = [
  '#F7F7F7',
  '#EFEFEF',
  '#EDEDEC',
  '#E0E2E0',
  '#BDBDBD',
  '#8A8A8A',
  '#595959',
  '#3D3D3D',
  '#2A2A2A',
  '#1A1A1A',
];

/** Tokens named as in Stitch, exposed as `--fseg-<name>` CSS variables. */
export const tokens = {
  primary: forest[7],
  'on-primary': '#FFFFFF',
  'primary-hover': forest[8],
  'primary-container': forest[0],
  'on-primary-container': forest[7],
  surface: grey[0],
  'on-surface': grey[9],
  'surface-card': '#FFFFFF',
  'surface-muted': grey[1],
  'ink-secondary': grey[6],
  'nav-text': '#DCE8E0',
  'nav-active-bg': forest[5],
  'on-nav-active': '#FFFFFF',
  'gold-accent': gold[5],
  'border-hairline': grey[3],
  'border-subtle': grey[2],
  'success-bg': forest[0],
  'on-success-bg': forest[7],
  'success-border': forest[3],
  'warning-bg': gold[0],
  'on-warning-bg': gold[8],
  'warning-border': gold[5],
  'info-bg': forest[0],
  'on-info-bg': forest[7],
  'info-border': forest[3],
  danger: brick[5],
  'on-danger': '#FFFFFF',
  'danger-bg': brick[0],
  'on-danger-bg': brick[7],
} as const;

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`--fseg-${name}`, value])),
  light: {
    '--mantine-color-body': tokens.surface,
    '--mantine-color-text': tokens['on-surface'],
    '--mantine-color-dimmed': tokens['ink-secondary'],
    '--mantine-color-default-border': tokens['border-hairline'],
  },
  dark: {},
});

export const theme = createTheme({
  colors: { forest, gold, brick, grey },
  primaryColor: 'forest',
  primaryShade: 7,
  white: '#FFFFFF',
  black: grey[9],
  fontFamily: '"Public Sans", sans-serif',
  fontFamilyMonospace: 'ui-monospace, SFMono-Regular, Menlo, monospace',
  // Stitch scale: label-sm 12, body-sm 13, body-md 14, title-md 16, headline-md 18.
  fontSizes: { xs: '12px', sm: '13px', md: '14px', lg: '16px', xl: '18px' },
  lineHeights: { xs: '16px', sm: '18px', md: '20px', lg: '24px', xl: '26px' },
  headings: {
    fontFamily: '"Public Sans", sans-serif',
    fontWeight: '700',
    sizes: {
      h1: { fontSize: '24px', lineHeight: '32px' }, // headline-lg
      h2: { fontSize: '18px', lineHeight: '26px' }, // headline-md
      h3: { fontSize: '16px', lineHeight: '24px', fontWeight: '600' }, // title-md
      h4: { fontSize: '14px', lineHeight: '20px', fontWeight: '600' }, // label-lg
    },
  },
  // 8 px grid (4 px half-step).
  spacing: { xs: '4px', sm: '8px', md: '16px', lg: '24px', xl: '32px' },
  // Radius 8 px (cards, fields, buttons), 6 px (badges), 4 px.
  radius: { xs: '4px', sm: '6px', md: '8px', lg: '8px', xl: '9999px' },
  defaultRadius: 'md',
  shadows: { xs: 'none', sm: 'none', md: 'none', lg: 'none', xl: 'none' },
  focusRing: 'auto',
  cursorType: 'pointer',
  components: {
    Button: { defaultProps: { size: 'sm' } },
    TextInput: { defaultProps: { size: 'sm' } },
    PasswordInput: { defaultProps: { size: 'sm' } },
    NumberInput: { defaultProps: { size: 'sm' } },
    Select: { defaultProps: { size: 'sm', allowDeselect: false, comboboxProps: { shadow: 'none' } } },
    MultiSelect: { defaultProps: { size: 'sm' } },
    Textarea: { defaultProps: { size: 'sm' } },
    Badge: { defaultProps: { radius: 'sm', variant: 'light' } },
    Modal: { defaultProps: { centered: true, closeOnClickOutside: false, overlayProps: { backgroundOpacity: 0.45 } } },
    Tooltip: { defaultProps: { withArrow: true } },
    Card: { defaultProps: { withBorder: true, radius: 'md', padding: 'lg' } },
    Paper: { defaultProps: { withBorder: true, radius: 'md' } },
  },
});

import { createTheme, type CSSVariablesResolver, type MantineColorsTuple } from '@mantine/core';

/**
 * Application theme: colours of the Stitch design system (docs/maquettes/stitch/design-system-stitch.md), shapes,
 * type and depth of the "thread of the year" path (proposal v3, DA-53), used by the common screen frame
 * (docs/ecrans/_gabarit-et-composants.md). No colour is written anywhere else: components use the Mantine colours
 * below or the `--fseg-*` CSS variables.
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

/** Fonts (served by the application, see styles/global.css). */
const TEXTE = '"Atkinson Hyperlegible Next", "Segoe UI", sans-serif';
const TITRE = '"Source Serif 4 Variable", Georgia, serif';
const CODE = '"Atkinson Hyperlegible Mono", ui-monospace, monospace';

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
  // Sign-in screen and side menu: forest green gradient, from the lightest to the darkest corner.
  'forest-light': forest[5],
  'forest-dark': forest[9],
  'gold-light': gold[3],
  'font-titre': TITRE,
  'font-code': CODE,
  // v3 shapes and depth: white cards on the grey page, outlined by a 1 px ring; the card that matters lifted.
  'radius-carte': '14px',
  'radius-champ': '10px',
  'ombre-carte': `0 0 0 1px ${grey[3]}`,
  'ombre-haute': '0 0 0 1px rgb(13 42 25 / 6%), 0 2px 4px rgb(13 42 25 / 4%), 0 18px 40px -12px rgb(13 42 25 / 16%)',
  'ombre-bouton': '0 1px 0 rgb(255 255 255 / 12%) inset, 0 4px 12px rgb(26 74 46 / 22%)',
} as const;

export const cssVariablesResolver: CSSVariablesResolver = () => ({
  variables: Object.fromEntries(Object.entries(tokens).map(([name, value]) => [`--fseg-${name}`, value])),
  light: {
    '--mantine-color-body': tokens.surface,
    '--mantine-color-text': tokens['on-surface'],
    '--mantine-color-dimmed': tokens['ink-secondary'],
    '--mantine-color-placeholder': tokens['ink-secondary'],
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
  fontFamily: TEXTE,
  fontFamilyMonospace: CODE,
  // Stitch scale: label-sm 12, body-sm 13, body-md 14, title-md 16, headline-md 18.
  fontSizes: { xs: '12px', sm: '13px', md: '14px', lg: '16px', xl: '18px' },
  lineHeights: { xs: '16px', sm: '18px', md: '20px', lg: '24px', xl: '26px' },
  // Serif titles (v3): screen 38, section 22, block 18; small headings stay in the text face.
  headings: {
    fontFamily: TITRE,
    fontWeight: '600',
    sizes: {
      h1: { fontSize: '38px', lineHeight: '44px' },
      h2: { fontSize: '22px', lineHeight: '28px' },
      h3: { fontSize: '18px', lineHeight: '24px', fontWeight: '600' },
      h4: { fontSize: '15px', lineHeight: '20px', fontWeight: '700' },
    },
  },
  // 8 px grid (4 px half-step).
  spacing: { xs: '4px', sm: '8px', md: '16px', lg: '24px', xl: '32px' },
  // v3 radii: 10 px (fields, buttons), 14 px (cards, windows), pills for badges.
  radius: { xs: '4px', sm: '8px', md: '10px', lg: '14px', xl: '9999px' },
  defaultRadius: 'md',
  shadows: {
    xs: 'none',
    sm: tokens['ombre-carte'],
    md: tokens['ombre-carte'],
    lg: tokens['ombre-haute'],
    xl: tokens['ombre-haute'],
  },
  focusRing: 'auto',
  cursorType: 'pointer',
  // Look of each Mantine component (v3): see also the `[data-variant]` rules of styles/global.css.
  components: {
    Button: { defaultProps: { size: 'sm' }, styles: { root: { fontWeight: 700 } } },
    ActionIcon: { defaultProps: { radius: 'md' } },
    TextInput: { defaultProps: { size: 'sm' } },
    PasswordInput: { defaultProps: { size: 'sm' } },
    NumberInput: { defaultProps: { size: 'sm' } },
    Select: { defaultProps: { size: 'sm', allowDeselect: false, comboboxProps: { shadow: 'lg', radius: 'md' } } },
    MultiSelect: { defaultProps: { size: 'sm', comboboxProps: { shadow: 'lg', radius: 'md' } } },
    Autocomplete: { defaultProps: { comboboxProps: { shadow: 'lg', radius: 'md' } } },
    Textarea: { defaultProps: { size: 'sm' } },
    InputWrapper: { styles: { label: { fontWeight: 700, marginBottom: 4 } } },
    Badge: {
      defaultProps: { radius: 'xl', variant: 'light' },
      styles: { root: { textTransform: 'none', fontWeight: 700 } },
    },
    Modal: {
      defaultProps: {
        centered: true,
        radius: 'lg',
        shadow: 'xl',
        closeOnClickOutside: false,
        overlayProps: { color: forest[9], backgroundOpacity: 0.4, blur: 2 },
      },
    },
    Menu: { defaultProps: { shadow: 'lg', radius: 'md' } },
    Popover: { defaultProps: { shadow: 'lg', radius: 'md' } },
    Tooltip: { defaultProps: { withArrow: true, radius: 'sm' } },
    Card: { defaultProps: { withBorder: false, radius: 'lg', padding: 'lg', shadow: 'sm' } },
    Paper: { defaultProps: { withBorder: false, radius: 'lg', shadow: 'sm' } },
    SegmentedControl: { defaultProps: { radius: 'md' } },
    Tabs: { defaultProps: { color: 'gold.5' } },
    Checkbox: { defaultProps: { radius: 'sm' } },
    Progress: { defaultProps: { radius: 'xl', color: 'forest.5' } },
    Table: { defaultProps: { verticalSpacing: 'sm', horizontalSpacing: 'md', highlightOnHoverColor: forest[0] } },
    Notification: { defaultProps: { radius: 'md' } },
  },
});

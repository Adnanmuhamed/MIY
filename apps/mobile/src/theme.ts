import { Platform } from 'react-native';

/** Colours, type and sizes of the approved design (docs/app-design). */
export const color = {
  deep: '#137333',
  green: '#34A853',
  go: '#178439',
  mint: '#E6F4EA',
  yellow: '#FBBC05',
  butter: '#FEF7E0',
  white: '#FFFFFF',
  mist: '#F3F7F3',
  line: '#E3E9E4',
  ink: '#202124',
  ink2: '#56615B',
  red: '#B3261E',
} as const;

export const face = {
  display: 'Manrope_800ExtraBold',
  title: 'Manrope_700Bold',
  text: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  strong: 'Inter_600SemiBold',
} as const;

export const radius = { photo: 20, card: 22, full: 999 } as const;
export const PAD = 20;
/** Room under a page for the floating bar. */
export const BAR = 104;

export const shadow = Platform.select({
  web: { boxShadow: '0 6px 24px rgba(32,33,36,0.16)' },
  default: {
    elevation: 8,
    shadowColor: '#202124',
    shadowOpacity: 0.16,
    shadowRadius: 14,
    shadowOffset: { width: 0, height: 6 },
  },
});

import { useColorScheme } from 'react-native';

const light = {
  scheme: 'light' as 'light' | 'dark',
  bg: '#F4F7FB',
  surface: '#FFFFFF',
  surfaceAlt: '#EEF3FA',
  border: '#E1E8F2',
  text: '#0B2545',
  textMuted: '#5B6B82',
  textFaint: '#8A98AD',
  primary: '#0066FF',
  onPrimary: '#FFFFFF',
  good: '#12A150',
  goodBg: '#E3F7EC',
  bad: '#DC3545',
  badBg: '#FDE8EA',
  warn: '#D98A00',
  warnBg: '#FFF3D6',
  info: '#0066FF',
  infoBg: '#E6EFFF',
  neutral: '#6B7A90',
  neutralBg: '#EDF0F5',
  shadow: '#0B2545',
};

const dark: typeof light = {
  ...light,
  scheme: 'dark',
  bg: '#0A1424',
  surface: '#111E33',
  surfaceAlt: '#16263E',
  border: '#223654',
  text: '#EAF1FC',
  textMuted: '#9FB0C8',
  textFaint: '#71829D',
  primary: '#3D8BFF',
  onPrimary: '#FFFFFF',
  good: '#34D17F',
  goodBg: '#10301F',
  bad: '#FF6B78',
  badBg: '#3A1820',
  warn: '#F5B83D',
  warnBg: '#3A2C0E',
  info: '#6FA8FF',
  infoBg: '#14294A',
  neutral: '#93A4BD',
  neutralBg: '#1A2A42',
  shadow: '#000000',
};

export type Theme = typeof light;

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

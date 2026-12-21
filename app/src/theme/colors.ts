export type ThemeColors = {
  background: string;
  surface: string;
  surfaceSecondary: string;
  primary: string;
  primaryLight: string;
  accent: string;
  text: string;
  textSecondary: string;
  muted: string;
  border: string;
  success: string;
  successLight: string;
  warning: string;
  warningLight: string;
  danger: string;
  dangerLight: string;
  shadow: string;
};

export const lightColors: ThemeColors = {
  background: '#F5F9FC',
  surface: '#FFFFFF',
  surfaceSecondary: '#EDF5FA',
  primary: '#5CC3FF',
  primaryLight: '#E1F4FF',
  accent: '#259FE8',
  text: '#172B3A',
  textSecondary: '#526779',
  muted: '#899BA9',
  border: '#E1EAF0',
  success: '#239B75',
  successLight: '#E2F5EE',
  warning: '#D99428',
  warningLight: '#FFF3DB',
  danger: '#D9535D',
  dangerLight: '#FDEBED',
  shadow: '#16344A',
};

export const darkColors: ThemeColors = {
  background: '#101A24',
  surface: '#182633',
  surfaceSecondary: '#203342',
  primary: '#5CC3FF',
  primaryLight: '#173D55',
  accent: '#83D2FF',
  text: '#F0F6FA',
  textSecondary: '#B0C1CE',
  muted: '#8295A4',
  border: '#2B4050',
  success: '#55C99C',
  successLight: '#193D34',
  warning: '#F0B95D',
  warningLight: '#44351D',
  danger: '#FF7880',
  dangerLight: '#48272D',
  shadow: '#000000',
};
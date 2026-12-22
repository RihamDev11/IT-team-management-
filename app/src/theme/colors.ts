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
  background: '#F7F7FB',
  surface: '#FFFFFF',
  surfaceSecondary: '#F1F0F8',
  primary: '#6955E8',
  primaryLight: '#EFECFF',
  accent: '#8978F5',
  text: '#25243A',
  textSecondary: '#66647A',
  muted: '#9694A8',
  border: '#EAE9F1',
  success: '#299B75',
  successLight: '#E5F6EF',
  warning: '#D99428',
  warningLight: '#FFF3DB',
  danger: '#D9535D',
  dangerLight: '#FDEBED',
  shadow: '#29234D',
};

export const darkColors: ThemeColors = {
  background: '#151421',
  surface: '#201E30',
  surfaceSecondary: '#29263C',
  primary: '#8978F5',
  primaryLight: '#332E50',
  accent: '#A99CFF',
  text: '#F5F3FF',
  textSecondary: '#C0BDD2',
  muted: '#918DA8',
  border: '#37334B',
  success: '#55C99C',
  successLight: '#193D34',
  warning: '#F0B95D',
  warningLight: '#44351D',
  danger: '#FF7880',
  dangerLight: '#48272D',
  shadow: '#000000',
};
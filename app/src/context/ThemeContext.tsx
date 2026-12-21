
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

import {
  darkTheme,
  lightTheme,
  type ThemePreference,
} from '@/theme';

import type { ThemeColors } from '@/theme';

const THEME_STORAGE_KEY = '@orbit/theme-preference';

interface ThemeContextValue {
  preference: ThemePreference;
  isDark: boolean;
  colors: ThemeColors;
  isThemeReady: boolean;
  setPreference: (preference: ThemePreference) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const systemColorScheme = useColorScheme();

  // Light mode is the default for users without a saved preference.
  const [preference, setPreferenceState] =
    useState<ThemePreference>('light');

  const [isThemeReady, setIsThemeReady] = useState(false);

  useEffect(() => {
    let active = true;

    const loadPreference = async () => {
      try {
        const savedPreference = await AsyncStorage.getItem(
          THEME_STORAGE_KEY
        );

        if (
          active &&
          (savedPreference === 'light' ||
            savedPreference === 'dark' ||
            savedPreference === 'system')
        ) {
          setPreferenceState(savedPreference);
        }
      } catch (error) {
        console.warn('Could not load theme preference:', error);
      } finally {
        if (active) {
          setIsThemeReady(true);
        }
      }
    };

    loadPreference();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isThemeReady) return;

    AsyncStorage.setItem(THEME_STORAGE_KEY, preference).catch((error) => {
      console.warn('Could not save theme preference:', error);
    });
  }, [preference, isThemeReady]);

  const setPreference = useCallback(
    (nextPreference: ThemePreference) => {
      setPreferenceState(nextPreference);
    },
    []
  );

  const isDark =
    preference === 'system'
      ? systemColorScheme === 'dark'
      : preference === 'dark';

  const colors = isDark ? darkTheme.colors : lightTheme.colors;

  const value = useMemo(
    () => ({
      preference,
      isDark,
      colors,
      isThemeReady,
      setPreference,
    }),
    [preference, isDark, colors, isThemeReady, setPreference]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error('useTheme must be used inside a ThemeProvider');
  }

  return context;
}

import React from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { usePathname, router } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

type Props = {
  onMenuPress?: () => void;
};

export default function Topbar({ onMenuPress }: Props) {
  const pathname = usePathname();
  const { user } = useAuth();
  const { colors, isDark, setPreference } = useTheme();

  const getPageTitle = () => {
    if (pathname === '/') return 'Dashboard';
    if (pathname.startsWith('/workspaces')) return 'Workspaces';
    if (pathname.startsWith('/projects')) return 'Projects';
    if (pathname.startsWith('/tasks')) return 'All Tasks';
    if (pathname.startsWith('/sprints')) return user?.role === 'manager' ? 'Sprints' : 'My Sprint';
    if (pathname.startsWith('/github')) return 'GitHub Activity';
    if (pathname.startsWith('/members')) return 'Members';
    if (pathname.startsWith('/notifications')) return 'Notifications';
    if (pathname.startsWith('/admin')) return 'Administration';

    return 'Orbit';
  };

  const toggleTheme = () => {
    setPreference(isDark ? 'light' : 'dark');
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderBottomColor: colors.border,
        },
      ]}
    >
      <View style={styles.leftSection}>
        {onMenuPress && (
          <Pressable
            onPress={onMenuPress}
            style={({ pressed }) => [
              styles.menuButton,
              {
                backgroundColor: pressed
                  ? colors.primaryLight
                  : colors.surfaceSecondary,
              },
            ]}
          >
            <Text style={[styles.menuIcon, { color: colors.text }]}>
              ☰
            </Text>
          </Pressable>
        )}

        <Text style={[styles.pageTitle, { color: colors.text }]}>
          {getPageTitle()}
        </Text>
      </View>

      <View style={styles.rightSection}>
        {!onMenuPress && <View
          style={[
            styles.searchContainer,
            {
              backgroundColor: colors.surfaceSecondary,
              borderColor: colors.border,
            },
          ]}
        >
          <Text style={[styles.searchIcon, { color: colors.muted }]}>
            ⌕
          </Text>

          <TextInput
            placeholder="Search..."
            placeholderTextColor={colors.muted}
            style={[styles.searchInput, { color: colors.text }]}
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>}

        <Pressable
          onPress={toggleTheme}
          style={({ pressed }) => [
            styles.iconButton,
            {
              backgroundColor: pressed
                ? colors.primaryLight
                : colors.surfaceSecondary,
            },
          ]}
        >
          <Text style={[styles.iconButtonText, { color: colors.text }]}>
            {isDark ? '☀' : '☾'}
          </Text>
        </Pressable>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Notifications"
          onPress={() => router.navigate('/notifications')}
          style={({ pressed }) => [
            styles.iconButton,
            {
              backgroundColor: pressed
                ? colors.primaryLight
                : colors.surfaceSecondary,
            },
          ]}
        >
          <Text style={[styles.iconButtonText, { color: colors.text }]}>
            ♧
          </Text>
        </Pressable>

        <View
          style={[
            styles.avatar,
            { backgroundColor: colors.primaryLight },
          ]}
        >
          <Text style={[styles.avatarText, { color: colors.primary }]}>
            {user?.full_name?.charAt(0).toUpperCase() ?? 'U'}
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    minHeight: 68,
    borderBottomWidth: 1,
    paddingHorizontal: 24,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    zIndex: 2,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 13,
    flex: 1,
    minWidth: 0,
  },
  pageTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  searchContainer: {
    height: 38,
    width: 190,
    borderRadius: 11,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 11,
  },
  searchIcon: {
    fontSize: 20,
    marginRight: 7,
  },
  searchInput: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    outlineStyle: 'none',
  } as any,
  iconButton: {
    height: 37,
    width: 37,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconButtonText: {
    fontSize: 18,
  },
  avatar: {
    height: 36,
    width: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    fontSize: 15,
    fontFamily: 'Inter_700Bold',
  },
  menuButton: {
    height: 37,
    width: 37,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuIcon: {
    fontSize: 19,
  },
});

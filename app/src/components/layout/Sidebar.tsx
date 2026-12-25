import React from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, usePathname } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

type NavigationItem = {
  label: string;
  route: string;
  icon: string;
};

const managerItems: NavigationItem[] = [
  { label: 'Dashboard', route: '/', icon: '⌂' },
  { label: 'Workspaces', route: '/workspaces', icon: '▦' },
  { label: 'Projects', route: '/projects', icon: '◫' },
  { label: 'All Tasks', route: '/tasks', icon: '☷' },
  { label: 'Sprints', route: '/sprints', icon: '◷' },
  { label: 'GitHub Activity', route: '/github', icon: '⌘' },
  { label: 'Members', route: '/members', icon: '♙' },
];

const developerItems: NavigationItem[] = [
  { label: 'My Tasks', route: '/', icon: '☷' },
  { label: 'My Sprint', route: '/sprints', icon: '◷' },
  { label: 'Notifications', route: '/notifications', icon: '♧' },
];

type Props = {
  collapsed?: boolean;
  onNavigate?: () => void;
};

export default function Sidebar({
  collapsed = false,
  onNavigate,
}: Props) {
  const { user, logout } = useAuth();
  const { colors } = useTheme();
  const pathname = usePathname();

  const isManager = user?.role === 'manager';
  const items = isManager ? managerItems : developerItems;

  const navigate = (route: string) => {
    router.push(route as any);
    onNavigate?.();
  };

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/login');
    } finally {
      onNavigate?.();
    }
  };

  const isActive = (route: string) => {
    if (route === '/') return pathname === '/';
    return pathname === route || pathname.startsWith(`${route}/`);
  };

  return (
    <View
      style={[
        styles.container,
        {
          backgroundColor: colors.surface,
          borderRightColor: colors.border,
          width: collapsed ? 76 : 252,
        },
      ]}
    >
      <View
        style={[
          styles.brandHeader,
          { borderBottomColor: colors.border },
        ]}
      >
        <View
          style={[
            styles.brandIcon,
            { backgroundColor: colors.primaryLight },
          ]}
        >
          <Text
            style={[
              styles.brandLetter,
              { color: colors.primary },
            ]}
          >
            O
          </Text>
        </View>

        {!collapsed && (
          <Text style={[styles.brandName, { color: colors.text }]}>
            Orbit
          </Text>
        )}
      </View>

      <ScrollView
        style={styles.navigation}
        contentContainerStyle={styles.navigationContent}
        showsVerticalScrollIndicator={false}
      >
        {items.map((item) => {
          const active = isActive(item.route);

          return (
            <Pressable
              key={item.label}
              accessibilityRole="button"
              accessibilityLabel={item.label}
              accessibilityState={{ selected: active }}
              onPress={() => navigate(item.route)}
              style={({ pressed }) => [
                styles.navigationItem,
                {
                  backgroundColor: active
                    ? colors.primaryLight
                    : pressed
                      ? colors.surfaceSecondary
                      : 'transparent',
                },
              ]}
            >
              <Text
                style={[
                  styles.navigationIcon,
                  {
                    color: active
                      ? colors.primary
                      : colors.muted,
                  },
                ]}
              >
                {item.icon}
              </Text>

              {!collapsed && (
                <Text
                  style={[
                    styles.navigationLabel,
                    {
                      color: active
                        ? colors.primary
                        : colors.textSecondary,
                    },
                  ]}
                >
                  {item.label}
                </Text>
              )}

              {active && (
                <View
                  style={[
                    styles.activeIndicator,
                    { backgroundColor: colors.primary },
                  ]}
                />
              )}
            </Pressable>
          );
        })}
      </ScrollView>

      <View
        style={[
          styles.sidebarFooter,
          { borderTopColor: colors.border },
        ]}
      >
        {!collapsed && (
          <View style={styles.profile}>
            <View
              style={[
                styles.profileAvatar,
                { backgroundColor: colors.primaryLight },
              ]}
            >
              <Text
                style={[
                  styles.profileInitial,
                  { color: colors.primary },
                ]}
              >
                {user?.full_name?.charAt(0).toUpperCase() ?? 'U'}
              </Text>
            </View>

            <Text
              style={[styles.profileName, { color: colors.text }]}
              numberOfLines={1}
            >
              {user?.full_name ?? 'User'}
            </Text>
          </View>
        )}

        <Pressable
          onPress={handleLogout}
          style={({ pressed }) => [
            styles.signOutButton,
            {
              backgroundColor: pressed
                ? colors.dangerLight
                : 'transparent',
            },
          ]}
        >
          <Text style={styles.signOutIcon}>↪</Text>

          {!collapsed && (
            <Text
              style={[
                styles.signOutText,
                { color: colors.danger },
              ]}
            >
              Sign out
            </Text>
          )}
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    height: '100%',
    borderRightWidth: 1,
    flexShrink: 0,
  },
  brandHeader: {
    height: 76,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    gap: 12,
    borderBottomWidth: 1,
  },
  brandIcon: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandLetter: {
    fontSize: 23,
    fontFamily: 'Inter_700Bold',
  },
  brandName: {
    fontSize: 19,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.5,
  },
  navigation: {
    flex: 1,
  },
  navigationContent: {
    paddingHorizontal: 13,
    paddingTop: 25,
    paddingBottom: 20,
  },
  navigationItem: {
    height: 46,
    borderRadius: 11,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    marginBottom: 5,
    gap: 13,
    position: 'relative',
  },
  navigationIcon: {
    width: 21,
    textAlign: 'center',
    fontSize: 19,
  },
  navigationLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    flex: 1,
  },
  activeIndicator: {
    width: 3,
    height: 21,
    borderRadius: 4,
    position: 'absolute',
    right: 0,
  },
  sidebarFooter: {
    borderTopWidth: 1,
    padding: 14,
    gap: 12,
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 3,
    paddingBottom: 4,
  },
  profileAvatar: {
    height: 36,
    width: 36,
    borderRadius: 11,
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileInitial: {
    fontSize: 15,
    fontFamily: 'Inter_700Bold',
  },
  profileName: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
    flex: 1,
  },
  signOutButton: {
    minHeight: 40,
    borderRadius: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 10,
  },
  signOutIcon: {
    color: '#D9535D',
    fontSize: 20,
  },
  signOutText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
});

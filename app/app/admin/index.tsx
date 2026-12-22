
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import {
  fetchAdminUsers,
  updateUserRole,
} from '@/services/adminApi';
import type { User } from '@/services/authApi';

const PAGE_SIZE = 20;

const FONT = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  bold: 'Inter_700Bold',
};

export default function AdminDashboard() {
  const { user, isLoading: authLoading, logout } = useAuth();
  const { isDark, preference, setPreference } = useTheme();
  const { width } = useWindowDimensions();

  const [users, setUsers] = useState<User[]>([]);
  const [page, setPage] = useState(1);
  const [totalUsers, setTotalUsers] = useState(0);
  const [totalPages, setTotalPages] = useState(1);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [savingUserId, setSavingUserId] = useState<number | null>(null);
  const [error, setError] = useState('');

  const isWide = width >= 900;
  const isCompact = width < 600;

  const colors = {
    background: isDark ? '#101827' : '#f5f7fb',
    surface: isDark ? '#1b2738' : '#ffffff',
    surfaceSecondary: isDark ? '#243247' : '#f1f5f9',
    text: isDark ? '#f1f5f9' : '#172033',
    muted: isDark ? '#9caec3' : '#64748b',
    border: isDark ? '#34445a' : '#e2e8f0',
    primary: '#5cc3ff',
    primaryText: '#075985',
    green: '#16a36a',
    greenBg: isDark ? '#123d32' : '#e5f8ef',
    purple: '#8b72ed',
    purpleBg: isDark ? '#332a55' : '#f0edff',
    orange: '#e99a3d',
    orangeBg: isDark ? '#49351f' : '#fff4e5',
    red: '#dc6262',
    redBg: isDark ? '#482929' : '#fff0f0',
  };

  const styles = useMemo(
    () => createStyles(colors, isCompact),
    [isDark, isCompact]
  );

  const loadUsers = useCallback(async () => {
    setError('');

    try {
      const response = await fetchAdminUsers({
        page,
        per_page: PAGE_SIZE,
      });

      setUsers(response.items);
      setTotalUsers(response.total);
      setTotalPages(Math.max(response.pages, 1));
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load user accounts.'
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [page]);

  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      router.replace('/login');
      return;
    }

    if (user.role !== 'admin') {
      router.replace('/');
      return;
    }

    setLoading(true);
    loadUsers();
  }, [authLoading, user, loadUsers]);

  const onRefresh = useCallback(() => {
    setRefreshing(true);
    loadUsers();
  }, [loadUsers]);

  const handleLogout = async () => {
    try {
      await logout();
      router.replace('/login');
    } catch {
      Alert.alert('Sign out failed', 'Please try again.');
    }
  };

  const handleRoleChange = (
    target: User,
    nextRole: 'manager' | 'developer'
  ) => {
    const action =
      nextRole === 'manager'
        ? 'promote this user to Manager'
        : 'change this user to Developer';

    Alert.alert(
      'Confirm role change',
      `Are you sure you want to ${action}?\n\n${target.full_name}`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Confirm',
          onPress: async () => {
            setSavingUserId(target.id);

            try {
              await updateUserRole(target.id, nextRole);
              await loadUsers();

              Alert.alert(
                'Role updated',
                `${target.full_name} is now a ${nextRole}.`
              );
            } catch (err) {
              Alert.alert(
                'Update failed',
                err instanceof Error
                  ? err.message
                  : 'Could not update this user role.'
              );
            } finally {
              setSavingUserId(null);
            }
          },
        },
      ]
    );
  };

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    if (!query) return users;

    return users.filter((item) =>
      [
        item.full_name,
        item.email,
        item.role,
      ].some((value) => value.toLowerCase().includes(query))
    );
  }, [users, search]);

  const managers = users.filter((item) => item.role === 'manager').length;
  const developers = users.filter((item) => item.role === 'developer').length;
  const activeUsers = users.filter((item) => item.is_active).length;

  if (authLoading || !user || user.role !== 'admin') {
    return (
      <SafeAreaView style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.mutedText}>Preparing Admin dashboard...</Text>
      </SafeAreaView>
    );
  }

  const renderMetric = (
    title: string,
    value: number | string,
    subtitle: string,
    accent: string,
    icon: string
  ) => (
    <View style={styles.metricCard}>
      <View style={styles.metricTop}>
        <Text style={styles.metricLabel}>{title}</Text>
        <View style={[styles.metricIcon, { backgroundColor: accent + '20' }]}>
          <Text style={[styles.metricIconText, { color: accent }]}>{icon}</Text>
        </View>
      </View>

      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricSubtitle}>{subtitle}</Text>
    </View>
  );

  const renderUser = (item: User) => {
    const isSaving = savingUserId === item.id;

    return (
      <View key={item.id} style={styles.userCard}>
        <View style={styles.userMain}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>
              {item.full_name.trim().charAt(0).toUpperCase()}
            </Text>
          </View>

          <View style={styles.userDetails}>
            <Text style={styles.userName} numberOfLines={1}>
              {item.full_name}
            </Text>
            <Text style={styles.userEmail} numberOfLines={1}>
              {item.email}
            </Text>
            <View style={styles.userMeta}>
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: item.is_active
                      ? colors.green
                      : colors.red,
                  },
                ]}
              />
              <Text style={styles.userMetaText}>
                {item.is_active ? 'Active account' : 'Inactive account'}
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.userActions}>
          <View
            style={[
              styles.roleBadge,
              {
                backgroundColor:
                  item.role === 'admin'
                    ? colors.purpleBg
                    : item.role === 'manager'
                      ? colors.orangeBg
                      : colors.greenBg,
              },
            ]}
          >
            <Text
              style={[
                styles.roleText,
                {
                  color:
                    item.role === 'admin'
                      ? colors.purple
                      : item.role === 'manager'
                        ? colors.orange
                        : colors.green,
                },
              ]}
            >
              {item.role.charAt(0).toUpperCase() + item.role.slice(1)}
            </Text>
          </View>

          {item.id !== user.id && item.role !== 'admin' && (
            <Pressable
              disabled={isSaving}
              style={[
                styles.roleButton,
                isSaving && styles.disabledButton,
              ]}
              onPress={() =>
                handleRoleChange(
                  item,
                  item.role === 'developer' ? 'manager' : 'developer'
                )
              }
            >
              {isSaving ? (
                <ActivityIndicator size="small" color={colors.primaryText} />
              ) : (
                <Text style={styles.roleButtonText}>
                  {item.role === 'developer' ? 'Promote' : 'Demote'}
                </Text>
              )}
            </Pressable>
          )}
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView
      style={styles.screen}
      edges={['top', 'left', 'right']}
    >
      <View style={styles.header}>
        <View style={styles.brand}>
          <View style={styles.brandIcon}>
            <Text style={styles.brandIconText}>O</Text>
          </View>
          <View>
            <Text style={styles.brandName}>Orbit</Text>
            <Text style={styles.brandSubtitle}>Administration</Text>
          </View>
        </View>

        <View style={styles.headerActions}>
          <Pressable
            style={styles.headerButton}
            onPress={() =>
              setPreference(isDark ? 'light' : 'dark')
            }
          >
            <Text style={styles.headerButtonText}>
              {isDark ? 'â˜€' : 'â˜¾'}
            </Text>
          </Pressable>

          <Pressable
            style={styles.logoutButton}
            onPress={handleLogout}
          >
            <Text style={styles.logoutText}>Sign out</Text>
          </Pressable>
        </View>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
          />
        }
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.welcomeBanner}>
          <View style={styles.bannerContent}>
            <Text style={styles.bannerEyebrow}>
              SYSTEM ADMINISTRATION
            </Text>
            <Text style={styles.bannerTitle}>
              Welcome back, {user.full_name.split(' ')[0]}!
            </Text>
            <Text style={styles.bannerDescription}>
              Manage Orbit accounts, monitor users, and control platform roles.
            </Text>
          </View>

          <View style={styles.bannerDecoration}>
            <Text style={styles.bannerDecorationText}>O</Text>
          </View>
        </View>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>Platform overview</Text>
            <Text style={styles.sectionSubtitle}>
              Account statistics and activity
            </Text>
          </View>
          <View style={styles.adminBadge}>
            <Text style={styles.adminBadgeText}>SYSTEM ADMIN</Text>
          </View>
        </View>

        <View style={styles.metricsGrid}>
          {renderMetric(
            'Total users',
            totalUsers,
            'Registered accounts',
            colors.primaryText,
            'U'
          )}
          {renderMetric(
            'Managers',
            managers,
            'On this page',
            colors.orange,
            'M'
          )}
          {renderMetric(
            'Developers',
            developers,
            'On this page',
            colors.purple,
            'D'
          )}
          {renderMetric(
            'Active users',
            activeUsers,
            'On this page',
            colors.green,
            'A'
          )}
        </View>

        <View style={styles.sectionHeading}>
          <View>
            <Text style={styles.sectionTitle}>User management</Text>
            <Text style={styles.sectionSubtitle}>
              Review accounts and manage global roles
            </Text>
          </View>
          <Text style={styles.totalLabel}>
            {totalUsers} accounts
          </Text>
        </View>

        <View style={styles.usersPanel}>
          <View style={styles.searchContainer}>
            <Text style={styles.searchIcon}>âŒ•</Text>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search name, email or role..."
              placeholderTextColor={colors.muted}
              style={styles.searchInput}
              autoCapitalize="none"
              autoCorrect={false}
            />
          </View>

          <Text style={styles.listCaption}>
            Showing users on page {page}. Search filters this page.
          </Text>

          {loading ? (
            <View style={styles.emptyState}>
              <ActivityIndicator size="large" color={colors.primary} />
              <Text style={styles.mutedText}>Loading accounts...</Text>
            </View>
          ) : error ? (
            <View style={styles.emptyState}>
              <Text style={styles.errorText}>{error}</Text>
              <Pressable
                style={styles.retryButton}
                onPress={() => {
                  setLoading(true);
                  loadUsers();
                }}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            </View>
          ) : filteredUsers.length === 0 ? (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>No users found</Text>
              <Text style={styles.mutedText}>
                Try another search term.
              </Text>
            </View>
          ) : (
            filteredUsers.map(renderUser)
          )}

          <View style={styles.pagination}>
            <Pressable
              disabled={page <= 1 || loading}
              onPress={() => setPage((current) => current - 1)}
              style={[
                styles.pageButton,
                (page <= 1 || loading) && styles.disabledButton,
              ]}
            >
              <Text style={styles.pageButtonText}>Previous</Text>
            </Pressable>

            <Text style={styles.pageLabel}>
              Page {page} of {totalPages}
            </Text>

            <Pressable
              disabled={page >= totalPages || loading}
              onPress={() => setPage((current) => current + 1)}
              style={[
                styles.pageButton,
                (page >= totalPages || loading) && styles.disabledButton,
              ]}
            >
              <Text style={styles.pageButtonText}>Next</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Orbit Â· System Administration
          </Text>
          <Text style={styles.footerText}>
            Signed in as {user.email}
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

function createStyles(
  colors: {
    background: string;
    surface: string;
    surfaceSecondary: string;
    text: string;
    muted: string;
    border: string;
    primary: string;
    primaryText: string;
    green: string;
    greenBg: string;
    purple: string;
    purpleBg: string;
    orange: string;
    orangeBg: string;
    red: string;
    redBg: string;
  },
  isCompact: boolean
) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.background,
    },
    loadingScreen: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: colors.background,
      gap: 14,
    },
    scroll: {
      flex: 1,
    },
    content: {
      paddingHorizontal: isCompact ? 16 : 32,
      paddingTop: 26,
      paddingBottom: 40,
      maxWidth: 1440,
      width: '100%',
      alignSelf: 'center',
    },
    header: {
      minHeight: 70,
      paddingHorizontal: isCompact ? 16 : 32,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    brand: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
    },
    brandIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    brandIconText: {
      color: '#075985',
      fontSize: 23,
      fontWeight: '900',
      fontFamily: FONT.bold,
    },
    brandName: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '800',
      fontFamily: FONT.bold,
    },
    brandSubtitle: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 2,
      fontFamily: FONT.regular,
    },
    headerActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    headerButton: {
      height: 38,
      width: 38,
      borderRadius: 11,
      backgroundColor: colors.surfaceSecondary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    headerButtonText: {
      color: colors.text,
      fontSize: 20,
      fontFamily: FONT.regular,
    },
    logoutButton: {
      backgroundColor: colors.surfaceSecondary,
      paddingHorizontal: 15,
      paddingVertical: 10,
      borderRadius: 10,
    },
    logoutText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: '700',
      fontFamily: FONT.bold,
    },
    welcomeBanner: {
      backgroundColor: '#5cc3ff',
      borderRadius: 18,
      padding: isCompact ? 21 : 30,
      minHeight: 175,
      overflow: 'hidden',
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 30,
    },
    bannerContent: {
      flex: 1,
      zIndex: 1,
    },
    bannerEyebrow: {
      color: '#075985',
      fontSize: 10,
      fontWeight: '900',
      letterSpacing: 1.5,
      marginBottom: 11,
      fontFamily: FONT.bold,
    },
    bannerTitle: {
      color: '#082f49',
      fontSize: isCompact ? 23 : 30,
      fontWeight: '900',
      marginBottom: 9,
      fontFamily: FONT.bold,
    },
    bannerDescription: {
      color: '#164e70',
      fontSize: 13,
      lineHeight: 20,
      maxWidth: 520,
      fontFamily: FONT.regular,
    },
    bannerDecoration: {
      width: isCompact ? 65 : 120,
      height: isCompact ? 65 : 120,
      borderRadius: 40,
      backgroundColor: 'rgba(255,255,255,0.22)',
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 12,
    },
    bannerDecorationText: {
      fontSize: isCompact ? 45 : 80,
      fontWeight: '900',
      color: 'rgba(7,89,133,0.35)',
      fontFamily: FONT.bold,
    },
    sectionHeading: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
      gap: 10,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 19,
      fontWeight: '800',
      fontFamily: FONT.bold,
    },
    sectionSubtitle: {
      color: colors.muted,
      fontSize: 12,
      marginTop: 5,
      fontFamily: FONT.regular,
    },
    adminBadge: {
      backgroundColor: colors.purpleBg,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 8,
    },
    adminBadgeText: {
      color: colors.purple,
      fontSize: 9,
      fontWeight: '900',
      letterSpacing: 0.7,
      fontFamily: FONT.bold,
    },
    metricsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 13,
      marginBottom: 32,
    },
    metricCard: {
      flexGrow: 1,
      flexBasis: isCompact ? '45%' : 180,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 15,
      padding: 17,
      minHeight: 130,
    },
    metricTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },
    metricLabel: {
      color: colors.muted,
      fontSize: 12,
      fontWeight: '600',
      fontFamily: FONT.medium,
    },
    metricIcon: {
      height: 30,
      width: 30,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },
    metricIconText: {
      fontSize: 13,
      fontWeight: '900',
      fontFamily: FONT.bold,
    },
    metricValue: {
      color: colors.text,
      fontSize: 27,
      fontWeight: '900',
      marginTop: 13,
      fontFamily: FONT.bold,
    },
    metricSubtitle: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 4,
      fontFamily: FONT.regular,
    },
    totalLabel: {
      color: colors.muted,
      fontSize: 12,
      fontWeight: '600',
      fontFamily: FONT.medium,
    },
    usersPanel: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: isCompact ? 13 : 20,
    },
    searchContainer: {
      height: 46,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
      backgroundColor: colors.surfaceSecondary,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 13,
    },
    searchIcon: {
      fontSize: 24,
      color: colors.muted,
      marginRight: 9,
      fontFamily: FONT.regular,
    },
    searchInput: {
      flex: 1,
      color: colors.text,
      fontSize: 13,
      fontFamily: FONT.regular,
      outlineStyle: 'none',
    } as any,
    listCaption: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 13,
      marginBottom: 7,
      fontFamily: FONT.regular,
    },
    userCard: {
      minHeight: 85,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
      paddingVertical: 13,
      flexDirection: isCompact ? 'column' : 'row',
      alignItems: isCompact ? 'stretch' : 'center',
      justifyContent: 'space-between',
      gap: 12,
    },
    userMain: {
      flexDirection: 'row',
      alignItems: 'center',
      flex: 1,
      gap: 12,
      minWidth: 0,
    },
    avatar: {
      height: 43,
      width: 43,
      borderRadius: 14,
      backgroundColor: colors.surfaceSecondary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: {
      color: colors.text,
      fontWeight: '800',
      fontSize: 17,
      fontFamily: FONT.bold,
    },
    userDetails: {
      flex: 1,
      minWidth: 0,
    },
    userName: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '800',
      fontFamily: FONT.bold,
    },
    userEmail: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 4,
      fontFamily: FONT.regular,
    },
    userMeta: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      marginTop: 6,
    },
    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    userMetaText: {
      color: colors.muted,
      fontSize: 10,
      fontFamily: FONT.regular,
    },
    userActions: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'flex-end',
      gap: 9,
    },
    roleBadge: {
      borderRadius: 7,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    roleText: {
      fontSize: 10,
      fontWeight: '800',
      fontFamily: FONT.bold,
    },
    roleButton: {
      backgroundColor: colors.primary,
      borderRadius: 8,
      paddingHorizontal: 12,
      paddingVertical: 9,
      minWidth: 72,
      alignItems: 'center',
    },
    roleButtonText: {
      color: colors.primaryText,
      fontSize: 10,
      fontWeight: '900',
      fontFamily: FONT.bold,
    },
    disabledButton: {
      opacity: 0.4,
    },
    emptyState: {
      minHeight: 150,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 12,
      padding: 20,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '800',
      fontFamily: FONT.bold,
    },
    mutedText: {
      color: colors.muted,
      fontSize: 12,
      fontFamily: FONT.regular,
    },
    errorText: {
      color: colors.red,
      fontSize: 13,
      textAlign: 'center',
      fontFamily: FONT.regular,
    },
    retryButton: {
      backgroundColor: colors.primary,
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 9,
    },
    retryText: {
      color: colors.primaryText,
      fontSize: 12,
      fontWeight: '800',
      fontFamily: FONT.bold,
    },
    pagination: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingTop: 18,
      gap: 10,
    },
    pageButton: {
      backgroundColor: colors.surfaceSecondary,
      borderRadius: 9,
      paddingHorizontal: 13,
      paddingVertical: 10,
    },
    pageButtonText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: '700',
      fontFamily: FONT.bold,
    },
    pageLabel: {
      color: colors.muted,
      fontSize: 11,
      fontWeight: '600',
      fontFamily: FONT.medium,
    },
    footer: {
      marginTop: 27,
      flexDirection: isCompact ? 'column' : 'row',
      justifyContent: 'space-between',
      gap: 7,
    },
    footerText: {
      color: colors.muted,
      fontSize: 10,
      fontFamily: FONT.regular,
    },
  });
}

import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { Link } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { fetchHealth, type HealthResponse } from '@/services/api';

type ConnectionState =
  | { status: 'loading' }
  | { status: 'online'; data: HealthResponse }
  | { status: 'offline'; message: string };

const PLANNED_MODULES = [
  'Workspaces & Projects',
  'Tasks & Kanban',
  'Sprints & Metrics',
  'GitHub Sync',
  'Dashboard',
  'AI Assistant',
];

/**
 * Home screen displaying auth state and live backend health status.
 * Adapts layout spacing and grid flow between phone and desktop viewports.
 */
export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;
  const { user, isLoading: authLoading, logout } = useAuth();

  const [connection, setConnection] = useState<ConnectionState>({
    status: 'loading',
  });
  const [signingOut, setSigningOut] = useState(false);

  const checkBackend = useCallback(async () => {
    setConnection({ status: 'loading' });
    try {
      const data = await fetchHealth();
      setConnection({ status: 'online', data });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Unable to reach API server';
      setConnection({ status: 'offline', message });
    }
  }, []);

  useEffect(() => {
    void checkBackend();
  }, [checkBackend]);

  const handleLogout = async () => {
    setSigningOut(true);
    try {
      await logout();
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={[
          styles.container,
          isWide ? styles.containerWide : styles.containerNarrow,
        ]}
      >
        <View style={[styles.card, isWide && styles.cardWide]}>
          <View style={styles.badge}>
            <Text style={styles.badgeText}>Step 2 · Authentication</Text>
          </View>

          <Text style={[styles.title, isWide && styles.titleWide]}>DevFlow</Text>
          <Text style={styles.subtitle}>
            Project management platform for software teams — one codebase for
            Web and Mobile.
          </Text>

          <View style={styles.authBox}>
            {authLoading ? (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color="#2563EB" />
                <Text style={styles.statusDetail}>Checking session...</Text>
              </View>
            ) : user ? (
              <View style={styles.signedInRow}>
                <View style={styles.userInfo}>
                  <Text style={styles.userName}>{user.full_name}</Text>
                  <Text style={styles.userEmail}>{user.email}</Text>
                  <View style={styles.roleBadge}>
                    <Text style={styles.roleBadgeText}>{user.role}</Text>
                  </View>
                </View>
                <Pressable
                  style={({ pressed }) => [
                    styles.secondaryButton,
                    (pressed || signingOut) && styles.buttonPressed,
                  ]}
                  disabled={signingOut}
                  onPress={() => void handleLogout()}
                  accessibilityRole="button"
                  accessibilityLabel="Sign out"
                >
                  <Text style={styles.secondaryButtonText}>
                    {signingOut ? 'Signing out...' : 'Sign out'}
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.authActions}>
                <Text style={styles.statusDetail}>
                  Sign in to access your projects and sprints.
                </Text>
                <View style={styles.actionRow}>
                  <Link href="/login" asChild>
                    <Pressable
                      style={({ pressed }) => [
                        styles.button,
                        pressed && styles.buttonPressed,
                      ]}
                      accessibilityRole="button"
                    >
                      <Text style={styles.buttonText}>Sign in</Text>
                    </Pressable>
                  </Link>
                  <Link href="/register" asChild>
                    <Pressable
                      style={({ pressed }) => [
                        styles.secondaryButton,
                        pressed && styles.buttonPressed,
                      ]}
                      accessibilityRole="button"
                    >
                      <Text style={styles.secondaryButtonText}>
                        Create account
                      </Text>
                    </Pressable>
                  </Link>
                </View>
              </View>
            )}
          </View>

          <View style={styles.statusBox} accessibilityLiveRegion="polite">
            <View style={styles.statusHeader}>
              <Text style={styles.statusLabel}>Backend API Status</Text>
              {connection.status === 'online' && (
                <View style={[styles.pill, styles.pillOnline]}>
                  <Text style={styles.pillOnlineText}>Online</Text>
                </View>
              )}
              {connection.status === 'offline' && (
                <View style={[styles.pill, styles.pillOffline]}>
                  <Text style={styles.pillOfflineText}>Offline</Text>
                </View>
              )}
            </View>

            {connection.status === 'loading' && (
              <View style={styles.loadingRow}>
                <ActivityIndicator size="small" color="#2563EB" />
                <Text style={styles.statusDetail}>Checking /api/health...</Text>
              </View>
            )}

            {connection.status === 'online' && (
              <Text style={styles.statusDetail}>
                {connection.data.service} v{connection.data.version} (
                {connection.data.status})
              </Text>
            )}

            {connection.status === 'offline' && (
              <Text style={styles.statusDetail}>
                {connection.message}. Start Flask with{' '}
                <Text style={styles.code}>python run.py</Text> in{' '}
                <Text style={styles.code}>backend/</Text>.
              </Text>
            )}

            <Pressable
              style={({ pressed }) => [
                styles.button,
                styles.recheckButton,
                pressed && styles.buttonPressed,
              ]}
              onPress={() => void checkBackend()}
              accessibilityRole="button"
              accessibilityLabel="Retry backend health check"
            >
              <Text style={styles.buttonText}>Recheck API</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>Upcoming Modules</Text>
          <View style={styles.grid}>
            {PLANNED_MODULES.map((moduleName) => (
              <View
                key={moduleName}
                style={[styles.moduleChip, isWide && styles.moduleChipWide]}
              >
                <Text style={styles.moduleText}>{moduleName}</Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  containerNarrow: {
    padding: 16,
  },
  containerWide: {
    padding: 32,
  },
  card: {
    width: '100%',
    maxWidth: 720,
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 20,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardWide: {
    padding: 36,
  },
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: '#EFF6FF',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 4,
    marginBottom: 16,
  },
  badgeText: {
    color: '#1D4ED8',
    fontSize: 12,
    fontWeight: '600',
  },
  title: {
    fontSize: 30,
    fontWeight: '700',
    color: '#0F172A',
    marginBottom: 8,
  },
  titleWide: {
    fontSize: 40,
  },
  subtitle: {
    fontSize: 15,
    lineHeight: 22,
    color: '#475569',
    marginBottom: 20,
  },
  authBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 16,
  },
  authActions: {
    gap: 12,
  },
  actionRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  signedInRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  userInfo: {
    gap: 2,
  },
  userName: {
    fontSize: 16,
    fontWeight: '700',
    color: '#0F172A',
  },
  userEmail: {
    fontSize: 14,
    color: '#475569',
  },
  roleBadge: {
    alignSelf: 'flex-start',
    marginTop: 6,
    backgroundColor: '#E0E7FF',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 2,
  },
  roleBadgeText: {
    color: '#3730A3',
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  statusBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 24,
  },
  statusHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  statusLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
  },
  pill: {
    paddingHorizontal: 10,
    paddingVertical: 2,
    borderRadius: 999,
  },
  pillOnline: {
    backgroundColor: '#DCFCE7',
  },
  pillOnlineText: {
    color: '#166534',
    fontSize: 12,
    fontWeight: '600',
  },
  pillOffline: {
    backgroundColor: '#FEE2E2',
  },
  pillOfflineText: {
    color: '#991B1B',
    fontSize: 12,
    fontWeight: '600',
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  statusDetail: {
    fontSize: 14,
    color: '#334155',
    lineHeight: 20,
  },
  code: {
    fontWeight: '600',
    color: '#0F172A',
  },
  button: {
    alignSelf: 'flex-start',
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  recheckButton: {
    marginTop: 12,
  },
  secondaryButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5E1',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
  },
  secondaryButtonText: {
    color: '#0F172A',
    fontSize: 14,
    fontWeight: '600',
  },
  buttonPressed: {
    opacity: 0.85,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  sectionTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#0F172A',
    marginBottom: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  moduleChip: {
    width: '100%',
    backgroundColor: '#F1F5F9',
    borderRadius: 8,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  moduleChipWide: {
    width: '48%',
  },
  moduleText: {
    fontSize: 14,
    color: '#334155',
    fontWeight: '500',
  },
});

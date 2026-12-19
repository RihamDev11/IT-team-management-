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

import { fetchHealth, type HealthResponse } from '@/services/api';

type ConnectionState =
  | { status: 'loading' }
  | { status: 'online'; data: HealthResponse }
  | { status: 'offline'; message: string };

const PLANNED_MODULES = [
  'Auth & Roles',
  'Workspaces & Projects',
  'Tasks & Kanban',
  'Sprints & Metrics',
  'GitHub Sync',
  'AI Assistant',
];

/**
 * Baseline home screen for Step 1.
 * Adapts layout spacing and grid flow between phone and desktop browser viewports.
 */
export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const isWide = width >= 768;

  const [connection, setConnection] = useState<ConnectionState>({
    status: 'loading',
  });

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
            <Text style={styles.badgeText}>Step 1 · Foundation</Text>
          </View>

          <Text style={[styles.title, isWide && styles.titleWide]}>DevFlow</Text>
          <Text style={styles.subtitle}>
            Project management platform for software teams — one codebase for
            Web and Mobile.
          </Text>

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
                pressed && styles.buttonPressed,
              ]}
              onPress={() => void checkBackend()}
              accessibilityRole="button"
              accessibilityLabel="Retry backend health check"
            >
              <Text style={styles.buttonText}>Recheck API</Text>
            </Pressable>
          </View>

          <Text style={styles.sectionTitle}>Planned Modules</Text>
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
    marginBottom: 24,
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
    marginTop: 12,
    backgroundColor: '#2563EB',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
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

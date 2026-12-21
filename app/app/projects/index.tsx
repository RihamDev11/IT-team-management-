
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { fetchWorkspaces } from '@/services/workspacesApi';
import {
  fetchWorkspaceProjects,
  type Project,
} from '@/services/projectsApi';

interface WorkspaceProjects {
  workspaceId: number;
  workspaceName: string;
  projects: Project[];
}

export default function ProjectsScreen() {
  const { user } = useAuth();

  const [groups, setGroups] = useState<WorkspaceProjects[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadProjects = useCallback(async () => {
    try {
      setLoading(true);
      setError('');

      const workspaceResponse = await fetchWorkspaces({
        page: 1,
        per_page: 100,
      });

      const results = await Promise.all(
        workspaceResponse.items.map(async (workspace) => {
          const response = await fetchWorkspaceProjects(
            workspace.id,
            1,
            100
          );

          return {
            workspaceId: workspace.id,
            workspaceName: workspace.name,
            projects: response.items,
          };
        })
      );

      setGroups(results);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load projects.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProjects();
  }, [loadProjects]);

  const totalProjects = groups.reduce(
    (total, group) => total + group.projects.length,
    0
  );

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.header}>
          <View>
            <Text style={styles.title}>Projects</Text>
            <Text style={styles.subtitle}>
              Projects across your workspaces
            </Text>
          </View>

          <Pressable
            style={styles.refreshButton}
            onPress={loadProjects}
          >
            <Text style={styles.refreshText}>Refresh</Text>
          </Pressable>
        </View>

        {!loading && !error && (
          <View style={styles.summaryCard}>
            <Text style={styles.summaryNumber}>{totalProjects}</Text>
            <Text style={styles.summaryLabel}>
              {totalProjects === 1 ? 'Project' : 'Projects'}
            </Text>
          </View>
        )}

        {loading ? (
          <View style={styles.center}>
            <ActivityIndicator size="large" color="#5cc3ff" />
            <Text style={styles.muted}>Loading projects...</Text>
          </View>
        ) : error ? (
          <View style={styles.card}>
            <Text style={styles.error}>{error}</Text>
            <Pressable
              style={styles.primaryButton}
              onPress={loadProjects}
            >
              <Text style={styles.primaryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : totalProjects === 0 ? (
          <View style={styles.card}>
            <Text style={styles.emptyTitle}>No projects yet</Text>
            <Text style={styles.muted}>
              Projects belonging to your workspaces will appear here.
            </Text>
            <Pressable
              style={styles.primaryButton}
              onPress={() => router.push('/workspaces')}
            >
              <Text style={styles.primaryButtonText}>
                View workspaces
              </Text>
            </Pressable>
          </View>
        ) : (
          groups.map((group) => (
            <View key={group.workspaceId} style={styles.section}>
              <Text style={styles.workspaceTitle}>
                {group.workspaceName}
              </Text>

              {group.projects.length === 0 ? (
                <Text style={styles.muted}>
                  No projects in this workspace.
                </Text>
              ) : (
                group.projects.map((project) => (
                  <Pressable
                    key={project.id}
                    style={({ pressed }) => [
                      styles.projectCard,
                      pressed && styles.pressed,
                    ]}
                    onPress={() =>
                      router.push(`/projects/${project.id}`)
                    }
                  >
                    <View style={styles.projectInfo}>
                      <Text style={styles.projectName}>
                        {project.name}
                      </Text>
                      <Text style={styles.projectDescription}>
                        {project.description?.trim() ||
                          'No description provided.'}
                      </Text>
                    </View>

                    <Text style={styles.arrow}>›</Text>
                  </Pressable>
                ))
              )}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f8fafc',
  },
  content: {
    width: '100%',
    maxWidth: 1100,
    alignSelf: 'center',
    padding: 24,
    gap: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0f172a',
  },
  subtitle: {
    fontSize: 14,
    color: '#64748b',
    marginTop: 6,
  },
  refreshButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#cbd5e1',
    backgroundColor: '#ffffff',
  },
  refreshText: {
    color: '#334155',
    fontWeight: '600',
  },
  summaryCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 20,
    gap: 4,
  },
  summaryNumber: {
    fontSize: 28,
    fontWeight: '700',
    color: '#0f172a',
  },
  summaryLabel: {
    fontSize: 14,
    color: '#64748b',
  },
  section: {
    gap: 12,
  },
  workspaceTitle: {
    fontSize: 17,
    fontWeight: '700',
    color: '#334155',
  },
  projectCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 10,
    padding: 18,
    gap: 12,
  },
  pressed: {
    opacity: 0.7,
  },
  projectInfo: {
    flex: 1,
    gap: 6,
  },
  projectName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#0f172a',
  },
  projectDescription: {
    fontSize: 13,
    color: '#64748b',
  },
  arrow: {
    fontSize: 26,
    color: '#94a3b8',
  },
  card: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#e2e8f0',
    borderRadius: 12,
    padding: 24,
    gap: 12,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#0f172a',
  },
  primaryButton: {
    alignSelf: 'flex-start',
    backgroundColor: '#5cc3ff',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
  },
  primaryButtonText: {
    color: '#0f172a',
    fontWeight: '700',
  },
  center: {
    padding: 40,
    alignItems: 'center',
    gap: 12,
  },
  muted: {
    color: '#64748b',
    fontSize: 14,
  },
  error: {
    color: '#dc2626',
    fontSize: 14,
  },
});

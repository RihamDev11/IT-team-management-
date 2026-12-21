
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router, useLocalSearchParams } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { fetchWorkspace } from '@/services/workspacesApi';
import {
  createProject,
  fetchWorkspaceProjects,
  type Project,
} from '@/services/projectsApi';

export default function WorkspaceProjectsScreen() {
  const { workspaceId } = useLocalSearchParams<{
    workspaceId: string;
  }>();

  const { user, isLoading: authLoading } = useAuth();

  const [workspaceName, setWorkspaceName] = useState('');
  const [workspaceRole, setWorkspaceRole] = useState('');

  const [projects, setProjects] = useState<Project[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const numericWorkspaceId = Number(workspaceId);
  const isValidWorkspaceId =
    Number.isInteger(numericWorkspaceId) && numericWorkspaceId > 0;

  const canCreateProjects = user?.role === 'manager';

  const loadWorkspaceData = useCallback(async () => {
    if (!isValidWorkspaceId) {
      setError('Invalid workspace ID.');
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    setError('');

    try {
      const [workspace, response] = await Promise.all([
        fetchWorkspace(numericWorkspaceId),
        fetchWorkspaceProjects(numericWorkspaceId),
      ]);

      setWorkspaceName(workspace.name);
      setWorkspaceRole(workspace.current_user_role);
      setProjects(response.items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load workspace projects.'
      );
    } finally {
      setIsLoading(false);
    }
  }, [numericWorkspaceId, isValidWorkspaceId]);

  useEffect(() => {
    if (!authLoading && user) {
      loadWorkspaceData();
    }
  }, [authLoading, user, loadWorkspaceData]);

  const handleCreateProject = async () => {
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();

    setError('');
    setSuccess('');

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setError('Project name must contain between 2 and 120 characters.');
      return;
    }

    if (trimmedDescription.length > 1000) {
      setError('Description cannot exceed 1000 characters.');
      return;
    }

    setIsCreating(true);

    try {
      await createProject(numericWorkspaceId, {
        name: trimmedName,
        description: trimmedDescription,
      });

      setName('');
      setDescription('');
      setSuccess('Project created successfully.');

      await loadWorkspaceData();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create the project.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  if (authLoading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color="#2563EB" />
        <Text style={styles.loadingText}>Checking your account...</Text>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.title}>Sign in required</Text>
        <Text style={styles.subtitle}>
          You need to sign in to view this workspace.
        </Text>

        <Link href="/login" asChild>
          <Pressable style={styles.primaryButton}>
            <Text style={styles.primaryButtonText}>Sign in</Text>
          </Pressable>
        </Link>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Pressable onPress={() => router.back()}>
            <Text style={styles.backLink}>← Back to workspaces</Text>
          </Pressable>

          <Text style={styles.title}>
            {workspaceName || 'Workspace'}
          </Text>

          <Text style={styles.subtitle}>
            Manage the projects belonging to this workspace.
          </Text>
        </View>

        {canCreateProjects && (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>Create a project</Text>

            <Text style={styles.label}>Project name</Text>

            <TextInput
              style={styles.input}
              placeholder="e.g. Mobile Application"
              placeholderTextColor="#94A3B8"
              value={name}
              onChangeText={setName}
              maxLength={120}
              editable={!isCreating}
            />

            <Text style={styles.label}>Description (optional)</Text>

            <TextInput
              style={[styles.input, styles.descriptionInput]}
              placeholder="Describe what this project is about..."
              placeholderTextColor="#94A3B8"
              value={description}
              onChangeText={setDescription}
              maxLength={1000}
              multiline
              textAlignVertical="top"
              editable={!isCreating}
            />

            <Pressable
              style={[
                styles.primaryButton,
                isCreating && styles.disabledButton,
              ]}
              onPress={handleCreateProject}
              disabled={isCreating}
            >
              {isCreating ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryButtonText}>
                  + Create project
                </Text>
              )}
            </Pressable>

            {success ? (
              <Text style={styles.successText}>{success}</Text>
            ) : null}
          </View>
        )}

        <View style={styles.listHeader}>
          <View>
            <Text style={styles.sectionTitle}>Projects</Text>

            <Text style={styles.listSubtitle}>
              {projects.length}{' '}
              {projects.length === 1 ? 'project' : 'projects'}
              {workspaceRole ? ` · ${workspaceRole}` : ''}
            </Text>
          </View>

          <Pressable
            onPress={loadWorkspaceData}
            disabled={isLoading}
          >
            <Text style={styles.refreshText}>Refresh</Text>
          </Pressable>
        </View>

        {error ? (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>{error}</Text>

            <Pressable
              style={styles.retryButton}
              onPress={loadWorkspaceData}
            >
              <Text style={styles.retryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : null}

        {isLoading ? (
          <View style={styles.emptyContainer}>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={styles.loadingText}>
              Loading projects...
            </Text>
          </View>
        ) : projects.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No projects yet</Text>

            <Text style={styles.emptyText}>
              {canCreateProjects
                ? 'Create your first project using the form above.'
                : 'You have not been assigned to any projects in this workspace yet.'}
            </Text>
          </View>
        ) : (
          <View style={styles.projectList}>
            {projects.map((project) => (
              <Pressable
                key={project.id}
                style={({ pressed }) => [
                  styles.projectCard,
                  pressed && styles.projectCardPressed,
                ]}
                onPress={() =>
                  router.push(`/projects/${project.id}`)
                }
                accessibilityRole="button"
                accessibilityLabel={`Open project ${project.name}`}
              >
                <View style={styles.projectHeader}>
                  <View style={styles.projectIcon}>
                    <Text style={styles.projectIconText}>
                      {project.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.projectInfo}>
                    <Text style={styles.projectName}>
                      {project.name}
                    </Text>

                    <Text style={styles.projectDescription}>
                      {project.description || 'No description provided.'}
                    </Text>
                  </View>

                  <Text style={styles.projectArrow}>→</Text>
                </View>

                <View style={styles.projectFooter}>
                  <Text style={styles.projectId}>
                    Project #{project.id}
                  </Text>

                  <Text style={styles.openProjectText}>
                    Open project
                  </Text>
                </View>
              </Pressable>
            ))}
          </View>
        )}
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
    alignItems: 'center',
    padding: 24,
    paddingTop: 24,
    paddingBottom: 60,
  },

  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
    padding: 24,
  },

  header: {
    width: '100%',
    maxWidth: 850,
    marginBottom: 28,
  },

  backLink: {
    color: '#2563EB',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 24,
  },

  title: {
    fontSize: 30,
    fontWeight: '800',
    color: '#0F172A',
  },

  subtitle: {
    marginTop: 8,
    fontSize: 15,
    lineHeight: 22,
    color: '#64748B',
  },

  card: {
    width: '100%',
    maxWidth: 850,
    padding: 24,
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginBottom: 32,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: '700',
    color: '#0F172A',
  },

  label: {
    marginTop: 20,
    marginBottom: 8,
    fontSize: 14,
    fontWeight: '600',
    color: '#334155',
  },

  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 9,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#0F172A',
    backgroundColor: '#FFFFFF',
  },

  descriptionInput: {
    minHeight: 90,
  },

  primaryButton: {
    marginTop: 22,
    backgroundColor: '#2563EB',
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
  },

  disabledButton: {
    opacity: 0.6,
  },

  primaryButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },

  successText: {
    marginTop: 14,
    color: '#15803D',
    fontSize: 14,
  },

  listHeader: {
    width: '100%',
    maxWidth: 850,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },

  listSubtitle: {
    marginTop: 5,
    fontSize: 13,
    color: '#64748B',
  },

  refreshText: {
    color: '#2563EB',
    fontWeight: '600',
    fontSize: 14,
  },

  loadingText: {
    marginTop: 12,
    color: '#64748B',
    fontSize: 14,
  },

  emptyContainer: {
    width: '100%',
    maxWidth: 850,
    minHeight: 150,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 14,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },

  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#334155',
  },

  emptyText: {
    marginTop: 8,
    color: '#64748B',
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 21,
  },

  errorContainer: {
    width: '100%',
    maxWidth: 850,
    padding: 18,
    backgroundColor: '#FEF2F2',
    borderWidth: 1,
    borderColor: '#FECACA',
    borderRadius: 12,
    marginBottom: 16,
  },

  errorText: {
    color: '#DC2626',
    fontSize: 14,
    lineHeight: 20,
  },

  retryButton: {
    alignSelf: 'flex-start',
    marginTop: 12,
    paddingHorizontal: 18,
    paddingVertical: 9,
    backgroundColor: '#2563EB',
    borderRadius: 8,
  },

  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },

  projectList: {
    width: '100%',
    maxWidth: 850,
    gap: 14,
  },

  projectCard: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },

  projectCardPressed: {
    backgroundColor: '#F8FAFC',
    borderColor: '#93C5FD',
  },

  projectHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },

  projectIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#EDE9FE',
    justifyContent: 'center',
    alignItems: 'center',
  },

  projectIconText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#6D28D9',
  },

  projectInfo: {
    flex: 1,
  },

  projectName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },

  projectDescription: {
    marginTop: 5,
    fontSize: 13,
    lineHeight: 19,
    color: '#64748B',
  },

  projectArrow: {
    fontSize: 22,
    color: '#94A3B8',
  },

  projectFooter: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  projectId: {
    fontSize: 12,
    color: '#94A3B8',
  },

  openProjectText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563EB',
  },
});

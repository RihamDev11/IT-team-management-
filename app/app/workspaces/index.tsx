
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
import { Link, router } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import {
  createWorkspace,
  fetchWorkspaces,
  type Workspace,
} from '@/services/workspacesApi';

export default function WorkspacesScreen() {
  const { user, isLoading: authLoading } = useAuth();

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadWorkspaces = useCallback(async () => {
    setIsLoading(true);
    setError('');

    try {
      const response = await fetchWorkspaces();
      setWorkspaces(response.items);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load your workspaces.'
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && user) {
      loadWorkspaces();
    }
  }, [authLoading, user, loadWorkspaces]);

  const handleCreateWorkspace = async () => {
    const trimmedName = name.trim();
    const trimmedDescription = description.trim();

    setError('');
    setSuccess('');

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setError('Workspace name must contain between 2 and 120 characters.');
      return;
    }

    if (trimmedDescription.length > 500) {
      setError('Description cannot exceed 500 characters.');
      return;
    }

    setIsCreating(true);

    try {
      await createWorkspace({
        name: trimmedName,
        description: trimmedDescription,
      });

      setName('');
      setDescription('');
      setSuccess('Workspace created successfully.');

      await loadWorkspaces();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to create the workspace.'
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
          You need to sign in to view your workspaces.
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
          <Link href="/" asChild>
            <Pressable>
              <Text style={styles.backLink}>← Back to home</Text>
            </Pressable>
          </Link>

          <Text style={styles.title}>My Workspaces</Text>

          <Text style={styles.subtitle}>
            Organize your teams and manage your projects.
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Create a workspace</Text>

          <Text style={styles.label}>Workspace name</Text>

          <TextInput
            style={styles.input}
            placeholder="e.g. University Project"
            placeholderTextColor="#94A3B8"
            value={name}
            onChangeText={setName}
            maxLength={120}
            editable={!isCreating}
          />

          <Text style={styles.label}>Description (optional)</Text>

          <TextInput
            style={[styles.input, styles.descriptionInput]}
            placeholder="What is this workspace for?"
            placeholderTextColor="#94A3B8"
            value={description}
            onChangeText={setDescription}
            maxLength={500}
            multiline
            textAlignVertical="top"
            editable={!isCreating}
          />

          <Pressable
            style={[
              styles.primaryButton,
              isCreating && styles.disabledButton,
            ]}
            onPress={handleCreateWorkspace}
            disabled={isCreating}
          >
            {isCreating ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.primaryButtonText}>
                + Create workspace
              </Text>
            )}
          </Pressable>

          {error ? (
            <Text style={styles.errorText}>{error}</Text>
          ) : null}

          {success ? (
            <Text style={styles.successText}>{success}</Text>
          ) : null}
        </View>

        <View style={styles.listHeader}>
          <View>
            <Text style={styles.sectionTitle}>Your workspaces</Text>
            <Text style={styles.listSubtitle}>
              {workspaces.length}{' '}
              {workspaces.length === 1 ? 'workspace' : 'workspaces'}
            </Text>
          </View>

          <Pressable onPress={loadWorkspaces} disabled={isLoading}>
            <Text style={styles.refreshText}>Refresh</Text>
          </Pressable>
        </View>

        {isLoading ? (
          <View style={styles.emptyContainer}>
            <ActivityIndicator size="large" color="#2563EB" />
            <Text style={styles.loadingText}>
              Loading workspaces...
            </Text>
          </View>
        ) : error && workspaces.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.errorText}>{error}</Text>

            <Pressable
              style={styles.retryButton}
              onPress={loadWorkspaces}
            >
              <Text style={styles.retryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : workspaces.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>No workspaces yet</Text>

            <Text style={styles.emptyText}>
              Create your first workspace using the form above.
            </Text>
          </View>
        ) : (
          <View style={styles.workspaceList}>
            {workspaces.map((workspace) => (
              <Pressable
                key={workspace.id}
                style={({ pressed }) => [
                  styles.workspaceCard,
                  pressed && styles.workspaceCardPressed,
                ]}
                onPress={() =>
                  router.push(`/workspaces/${workspace.id}`)
                }
                accessibilityRole="button"
                accessibilityLabel={`Open ${workspace.name} workspace`}
              >
                <View style={styles.workspaceHeader}>
                  <View style={styles.workspaceIcon}>
                    <Text style={styles.workspaceIconText}>
                      {workspace.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.workspaceInfo}>
                    <Text style={styles.workspaceName}>
                      {workspace.name}
                    </Text>

                    <Text style={styles.workspaceDescription}>
                      {workspace.description || 'No description provided.'}
                    </Text>
                  </View>
                </View>

                <View style={styles.workspaceFooter}>
                  <View
                    style={[
                      styles.roleBadge,
                      workspace.current_user_role === 'manager'
                        ? styles.managerBadge
                        : workspace.current_user_role === 'admin'
                          ? styles.adminBadge
                          : styles.developerBadge,
                    ]}
                  >
                    <Text
                      style={[
                        styles.roleText,
                        workspace.current_user_role === 'manager'
                          ? styles.managerText
                          : workspace.current_user_role === 'admin'
                            ? styles.adminText
                            : styles.developerText,
                      ]}
                    >
                      {workspace.current_user_role}
                    </Text>
                  </View>

                  <Text style={styles.openWorkspaceText}>
                    Open workspace →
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
    maxWidth: 750,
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
    textAlign: 'center',
  },

  card: {
    width: '100%',
    maxWidth: 750,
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

  errorText: {
    marginTop: 14,
    color: '#DC2626',
    fontSize: 14,
    lineHeight: 20,
  },

  successText: {
    marginTop: 14,
    color: '#15803D',
    fontSize: 14,
  },

  listHeader: {
    width: '100%',
    maxWidth: 750,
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
    maxWidth: 750,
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
  },

  retryButton: {
    marginTop: 16,
    paddingHorizontal: 20,
    paddingVertical: 10,
    backgroundColor: '#2563EB',
    borderRadius: 8,
  },

  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },

  workspaceList: {
    width: '100%',
    maxWidth: 750,
    gap: 14,
  },

  workspaceCard: {
    backgroundColor: '#FFFFFF',
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },

  workspaceCardPressed: {
    backgroundColor: '#F8FAFC',
    borderColor: '#93C5FD',
  },

  workspaceHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },

  workspaceIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#DBEAFE',
    justifyContent: 'center',
    alignItems: 'center',
  },

  workspaceIconText: {
    fontSize: 20,
    fontWeight: '800',
    color: '#1D4ED8',
  },

  workspaceInfo: {
    flex: 1,
  },

  workspaceName: {
    fontSize: 17,
    fontWeight: '700',
    color: '#0F172A',
  },

  workspaceDescription: {
    marginTop: 5,
    fontSize: 13,
    lineHeight: 19,
    color: '#64748B',
  },

  workspaceFooter: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  roleBadge: {
    paddingHorizontal: 11,
    paddingVertical: 5,
    borderRadius: 20,
  },

  managerBadge: {
    backgroundColor: '#DBEAFE',
  },

  developerBadge: {
    backgroundColor: '#F1F5F9',
  },

  adminBadge: {
    backgroundColor: '#EDE9FE',
  },

  roleText: {
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'capitalize',
  },

  managerText: {
    color: '#1D4ED8',
  },

  developerText: {
    color: '#475569',
  },

  adminText: {
    color: '#6D28D9',
  },

  openWorkspaceText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#2563EB',
  },

  workspaceId: {
    fontSize: 12,
    color: '#94A3B8',
  },
});

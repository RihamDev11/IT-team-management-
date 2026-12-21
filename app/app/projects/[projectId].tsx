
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
import {
  deleteProject,
  fetchProject,
  updateProject,
  type Project,
} from '@/services/projectsApi';

export default function ProjectDetailsScreen() {
  const { projectId: projectIdParam } = useLocalSearchParams<{
    projectId: string;
  }>();

  const { user } = useAuth();

  const projectId = Number(projectIdParam);
  const canManage = user?.role === 'manager';

  const [project, setProject] = useState<Project | null>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const loadProject = useCallback(async () => {
    if (!Number.isInteger(projectId) || projectId <= 0) {
      setError('Invalid project ID.');
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError('');

      const result = await fetchProject(projectId);

      setProject(result);
      setName(result.name);
      setDescription(result.description ?? '');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to load project.'
      );
    } finally {
      setLoading(false);
    }
  }, [projectId]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Project name is required.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const updated = await updateProject(projectId, {
        name: name.trim(),
        description: description.trim(),
      });

      setProject(updated);
      setName(updated.name);
      setDescription(updated.description ?? '');
      setEditing(false);
      setSuccess('Project updated successfully.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to update project.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleCancelEdit = () => {
    setName(project?.name ?? '');
    setDescription(project?.description ?? '');
    setEditing(false);
    setError('');
    setSuccess('');
  };

  const handleDelete = async () => {
    try {
      setDeleting(true);
      setError('');

      await deleteProject(projectId);

      router.replace('/workspaces');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Unable to delete project.'
      );
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <ActivityIndicator size="large" color="#6366f1" />
        <Text style={styles.muted}>Loading project...</Text>
      </SafeAreaView>
    );
  }

  if (!project) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <Link href="/workspaces" style={styles.backLink}>
            ← Back to workspaces
          </Link>

          <Text style={styles.error}>
            {error || 'Project not found.'}
          </Text>

          <Pressable style={styles.primaryButton} onPress={loadProject}>
            <Text style={styles.primaryButtonText}>Try again</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Link href="/workspaces" style={styles.backLink}>
          ← Back to workspaces
        </Link>

        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.eyebrow}>PROJECT</Text>
            <Text style={styles.title}>{project.name}</Text>
            <Text style={styles.subtitle}>
              Project #{project.id}
            </Text>
          </View>

          {canManage && !editing && (
            <Pressable
              style={styles.secondaryButton}
              onPress={() => {
                setError('');
                setSuccess('');
                setEditing(true);
              }}
            >
              <Text style={styles.secondaryButtonText}>Edit project</Text>
            </Pressable>
          )}
        </View>

        {!!error && <Text style={styles.error}>{error}</Text>}
        {!!success && <Text style={styles.success}>{success}</Text>}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Project information</Text>

          <Text style={styles.label}>Project name</Text>
          {editing ? (
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Enter project name"
              style={styles.input}
              maxLength={120}
            />
          ) : (
            <Text style={styles.value}>{project.name}</Text>
          )}

          <Text style={styles.label}>Description</Text>
          {editing ? (
            <TextInput
              value={description}
              onChangeText={setDescription}
              placeholder="Describe this project..."
              style={[styles.input, styles.textArea]}
              multiline
              textAlignVertical="top"
              maxLength={1000}
            />
          ) : (
            <Text style={styles.description}>
              {project.description?.trim() || 'No description provided.'}
            </Text>
          )}

          <Text style={styles.label}>Created</Text>
          <Text style={styles.value}>
            {project.created_at
              ? new Date(project.created_at).toLocaleDateString()
              : 'Unknown'}
          </Text>

          {editing && (
            <View style={styles.actions}>
              <Pressable
                style={styles.primaryButton}
                onPress={handleSave}
                disabled={saving}
              >
                <Text style={styles.primaryButtonText}>
                  {saving ? 'Saving...' : 'Save changes'}
                </Text>
              </Pressable>

              <Pressable
                style={styles.secondaryButton}
                onPress={handleCancelEdit}
                disabled={saving}
              >
                <Text style={styles.secondaryButtonText}>Cancel</Text>
              </Pressable>
            </View>
          )}
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Project members</Text>
          <Text style={styles.description}>
            Developer assignments will be available here in the next step.
          </Text>
        </View>

        {canManage && !editing && (
          <View style={styles.dangerCard}>
            <Text style={styles.dangerTitle}>Danger zone</Text>
            <Text style={styles.description}>
              Deleting this project is a permanent action.
            </Text>

            {!confirmDelete ? (
              <Pressable
                style={styles.deleteButton}
                onPress={() => setConfirmDelete(true)}
              >
                <Text style={styles.deleteButtonText}>
                  Delete project
                </Text>
              </Pressable>
            ) : (
              <View style={styles.confirmArea}>
                <Text style={styles.error}>
                  Are you sure you want to delete this project?
                </Text>

                <View style={styles.actions}>
                  <Pressable
                    style={styles.deleteButton}
                    onPress={handleDelete}
                    disabled={deleting}
                  >
                    <Text style={styles.deleteButtonText}>
                      {deleting ? 'Deleting...' : 'Confirm deletion'}
                    </Text>
                  </Pressable>

                  <Pressable
                    style={styles.secondaryButton}
                    onPress={() => setConfirmDelete(false)}
                    disabled={deleting}
                  >
                    <Text style={styles.secondaryButtonText}>Cancel</Text>
                  </Pressable>
                </View>
              </View>
            )}
          </View>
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
  center: {
    flex: 1,
    backgroundColor: '#f8fafc',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  content: {
    width: '100%',
    maxWidth: 1000,
    alignSelf: 'center',
    padding: 24,
    gap: 20,
  },
  backLink: {
    color: '#6366f1',
    fontSize: 14,
    fontWeight: '600',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 16,
  },
  headerText: {
    flex: 1,
    gap: 6,
  },
  eyebrow: {
    color: '#64748b',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    color: '#0f172a',
    fontSize: 28,
    fontWeight: '700',
  },
  subtitle: {
    color: '#64748b',
    fontSize: 14,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 24,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    gap: 12,
  },
  sectionTitle: {
    color: '#0f172a',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 8,
  },
  label: {
    color: '#64748b',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 8,
  },
  value: {
    color: '#0f172a',
    fontSize: 15,
  },
  description: {
    color: '#475569',
    fontSize: 14,
    lineHeight: 22,
  },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    padding: 12,
    fontSize: 15,
    color: '#0f172a',
    backgroundColor: '#ffffff',
  },
  textArea: {
    minHeight: 120,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: 12,
    marginTop: 12,
  },
  primaryButton: {
    backgroundColor: '#6366f1',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  primaryButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  secondaryButton: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  secondaryButtonText: {
    color: '#334155',
    fontSize: 14,
    fontWeight: '600',
  },
  dangerCard: {
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#fecaca',
    borderRadius: 12,
    padding: 24,
    gap: 12,
  },
  dangerTitle: {
    color: '#b91c1c',
    fontSize: 18,
    fontWeight: '700',
  },
  deleteButton: {
    backgroundColor: '#dc2626',
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 18,
    alignItems: 'center',
  },
  deleteButtonText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
  },
  confirmArea: {
    gap: 8,
  },
  error: {
    color: '#dc2626',
    fontSize: 14,
  },
  success: {
    color: '#15803d',
    fontSize: 14,
  },
  muted: {
    color: '#64748b',
    fontSize: 14,
  },
});

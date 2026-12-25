
import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router, useLocalSearchParams } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import SprintForm from '@/components/SprintForm';

import {
  addProjectMember,
  deleteProject,
  fetchProject,
  fetchProjectMembers,
  removeProjectMember,
  updateProject,
  type Project,
  type ProjectMember,
} from '@/services/projectsApi';

export default function ProjectDetailsScreen() {
  const { projectId: projectIdParam } = useLocalSearchParams<{
    projectId: string;
  }>();

  const { user } = useAuth();
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();

  const projectId = Number(projectIdParam);
  const canManage = user?.role === 'manager';
  const isWide = width >= 1000;

  const styles = createStyles(colors, isDark, isWide);

  const [project, setProject] = useState<Project | null>(null);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const [members, setMembers] = useState<ProjectMember[]>([]);
  const [memberEmail, setMemberEmail] = useState('');

  const [loading, setLoading] = useState(true);
  const [membersLoading, setMembersLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [addingMember, setAddingMember] = useState(false);

  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [memberActionId, setMemberActionId] = useState<number | null>(
    null
  );

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [memberError, setMemberError] = useState('');
  const [memberSuccess, setMemberSuccess] = useState('');

  const loadMembers = useCallback(async () => {
    try {
      setMembersLoading(true);
      setMemberError('');

      const result = await fetchProjectMembers(projectId, 1, 100);

      setMembers(result.items);
    } catch (err) {
      setMemberError(
        err instanceof Error
          ? err.message
          : 'Unable to load project members.'
      );
    } finally {
      setMembersLoading(false);
    }
  }, [projectId]);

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

      await loadMembers();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to load project.'
      );
    } finally {
      setLoading(false);
    }
  }, [projectId, loadMembers]);

  useEffect(() => {
    loadProject();
  }, [loadProject]);

  const handleSave = async () => {
    const trimmedName = name.trim();

    if (trimmedName.length < 2 || trimmedName.length > 120) {
      setError(
        'Project name must contain between 2 and 120 characters.'
      );
      return;
    }

    if (description.trim().length > 1000) {
      setError('Description cannot exceed 1000 characters.');
      return;
    }

    try {
      setSaving(true);
      setError('');
      setSuccess('');

      const updated = await updateProject(projectId, {
        name: trimmedName,
        description: description.trim(),
      });

      setProject(updated);
      setName(updated.name);
      setDescription(updated.description ?? '');
      setEditing(false);

      setSuccess('Project updated successfully.');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to update project.'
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

  const handleAddMember = async () => {
    const email = memberEmail.trim().toLowerCase();

    if (!email) {
      setMemberError('Please enter a developer email address.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setMemberError('Please enter a valid email address.');
      return;
    }

    try {
      setAddingMember(true);
      setMemberError('');
      setMemberSuccess('');

      await addProjectMember(projectId, email);

      setMemberEmail('');

      await loadMembers();

      setMemberSuccess('Developer successfully added to the project.');
    } catch (err) {
      setMemberError(
        err instanceof Error
          ? err.message
          : 'Unable to add developer.'
      );
    } finally {
      setAddingMember(false);
    }
  };

  const handleRemoveMember = async (userId: number) => {
    try {
      setMemberActionId(userId);
      setMemberError('');
      setMemberSuccess('');

      await removeProjectMember(projectId, userId);

      await loadMembers();

      setMemberSuccess('Developer removed from the project.');
    } catch (err) {
      setMemberError(
        err instanceof Error
          ? err.message
          : 'Unable to remove developer.'
      );
    } finally {
      setMemberActionId(null);
    }
  };

  const handleDelete = async () => {
    try {
      setDeleting(true);
      setError('');

      await deleteProject(projectId);

      router.replace('/workspaces');
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to delete project.'
      );

      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.center}>
        <View style={styles.loadingIcon}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>

        <Text style={styles.loadingTitle}>
          Loading project
        </Text>

        <Text style={styles.muted}>
          Getting your project information ready...
        </Text>
      </SafeAreaView>
    );
  }

  if (!project) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.content}>
          <Link href="/workspaces" asChild>
            <Pressable style={styles.backButton}>
              <Text style={styles.backButtonText}>
                ← Back to workspaces
              </Text>
            </Pressable>
          </Link>

          <View style={styles.stateCard}>
            <View style={styles.emptyIcon}>
              <Text style={styles.emptyIconText}>!</Text>
            </View>

            <Text style={styles.stateTitle}>
              Project unavailable
            </Text>

            <Text style={styles.muted}>
              {error || 'Project not found.'}
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={loadProject}
            >
              <Text style={styles.primaryButtonText}>
                Try again
              </Text>
            </Pressable>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Navigation */}
        <View style={styles.navigation}>
          <Pressable
            style={styles.backButton}
            onPress={() => router.back()}
          >
            <Text style={styles.backButtonText}>
              ← Back
            </Text>
          </Pressable>

          <Text style={styles.breadcrumb}>
            Workspaces / Projects / Details
          </Text>
        </View>

        {project.can_create_sprints && <SprintForm key={project.id} projectId={project.id} />}

        {/* Project hero */}
        <View style={styles.hero}>
          <View style={styles.heroContent}>
            <View style={styles.heroEyebrow}>
              <View style={styles.heroDot} />
              <Text style={styles.heroEyebrowText}>
                PROJECT OVERVIEW
              </Text>
            </View>

            <Text style={styles.heroTitle} numberOfLines={2}>
              {project.name}
            </Text>

            <Text style={styles.heroDescription} numberOfLines={3}>
              {project.description?.trim() ||
                'Manage your project, coordinate your team and keep your work moving forward.'}
            </Text>

            <View style={styles.heroMeta}>
              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>
                  PROJECT #{project.id}
                </Text>
              </View>

              <View style={styles.heroPill}>
                <Text style={styles.heroPillText}>
                  {members.length}{' '}
                  {members.length === 1 ? 'MEMBER' : 'MEMBERS'}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.heroArtwork}>
            <View style={styles.heroOrbOuter}>
              <View style={styles.heroOrbInner}>
                <Text style={styles.heroOrbLetter}>
                  {project.name.charAt(0).toUpperCase()}
                </Text>
              </View>
            </View>

            <View style={styles.heroSmallOrb} />
            <View style={styles.heroSmallOrbSecond} />
          </View>
        </View>

        {/* Notifications */}
        {!!error && (
          <View style={styles.errorBanner}>
            <Text style={styles.errorBannerText}>
              {error}
            </Text>
          </View>
        )}

        {!!success && (
          <View style={styles.successBanner}>
            <Text style={styles.successBannerText}>
              {success}
            </Text>
          </View>
        )}

        {/* Project summary */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={styles.statIconPurple}>
              <Text style={styles.statIconText}>▦</Text>
            </View>

            <View style={styles.statInfo}>
              <Text style={styles.statNumber}>
                {members.length}
              </Text>
              <Text style={styles.statLabel}>
                Project members
              </Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={styles.statIconGreen}>
              <Text style={styles.statIconText}>◷</Text>
            </View>

            <View style={styles.statInfo}>
              <Text style={styles.statNumber}>
                {project.created_at
                  ? new Date(project.created_at).toLocaleDateString()
                  : '—'}
              </Text>
              <Text style={styles.statLabel}>
                Created date
              </Text>
            </View>
          </View>
        </View>

        {/* Project information */}
        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <View style={styles.cardHeading}>
              <View style={styles.sectionIcon}>
                <Text style={styles.sectionIconText}>✦</Text>
              </View>

              <View style={styles.headingText}>
                <Text style={styles.sectionTitle}>
                  Project information
                </Text>

                <Text style={styles.sectionSubtitle}>
                  Details and description of your project.
                </Text>
              </View>
            </View>

            {canManage && !editing && (
              <Pressable
                style={styles.editButton}
                onPress={() => {
                  setError('');
                  setSuccess('');
                  setEditing(true);
                }}
              >
                <Text style={styles.editButtonText}>
                  ✎ Edit
                </Text>
              </Pressable>
            )}
          </View>

          <View style={styles.divider} />

          <View style={styles.infoField}>
            <Text style={styles.label}>
              Project name
            </Text>

            {editing ? (
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Enter project name"
                placeholderTextColor={colors.muted}
                style={styles.input}
                maxLength={120}
                editable={!saving}
              />
            ) : (
              <Text style={styles.value}>
                {project.name}
              </Text>
            )}
          </View>

          <View style={styles.infoField}>
            <Text style={styles.label}>
              Description
            </Text>

            {editing ? (
              <TextInput
                value={description}
                onChangeText={setDescription}
                placeholder="Describe this project..."
                placeholderTextColor={colors.muted}
                style={[styles.input, styles.textArea]}
                multiline
                textAlignVertical="top"
                maxLength={1000}
                editable={!saving}
              />
            ) : (
              <Text style={styles.description}>
                {project.description?.trim() ||
                  'No description provided.'}
              </Text>
            )}
          </View>

          <View style={styles.infoField}>
            <Text style={styles.label}>
              Created
            </Text>

            <Text style={styles.value}>
              {project.created_at
                ? new Date(project.created_at).toLocaleDateString(
                    undefined,
                    {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric',
                    }
                  )
                : 'Unknown'}
            </Text>
          </View>

          {editing && (
            <View style={styles.actions}>
              <Pressable
                style={[
                  styles.primaryButton,
                  saving && styles.disabledButton,
                ]}
                onPress={handleSave}
                disabled={saving}
              >
                {saving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    Save changes
                  </Text>
                )}
              </Pressable>

              <Pressable
                style={styles.secondaryButton}
                onPress={handleCancelEdit}
                disabled={saving}
              >
                <Text style={styles.secondaryButtonText}>
                  Cancel
                </Text>
              </Pressable>
            </View>
          )}
        </View>

        {/* Project members */}
        <View style={styles.card}>
          <View style={styles.membersHeader}>
            <View style={styles.cardHeading}>
              <View style={styles.sectionIconGreen}>
                <Text style={styles.sectionIconGreenText}>
                  ◈
                </Text>
              </View>

              <View style={styles.headingText}>
                <Text style={styles.sectionTitle}>
                  Project members
                </Text>

                <Text style={styles.sectionSubtitle}>
                  {members.length}{' '}
                  {members.length === 1 ? 'developer' : 'developers'}{' '}
                  assigned to this project.
                </Text>
              </View>
            </View>

            <Pressable
              style={styles.refreshButton}
              onPress={loadMembers}
              disabled={membersLoading}
            >
              <Text style={styles.refreshButtonText}>
                {membersLoading ? 'Loading...' : '↻ Refresh'}
              </Text>
            </Pressable>
          </View>

          {!!memberError && (
            <View style={styles.errorBanner}>
              <Text style={styles.errorBannerText}>
                {memberError}
              </Text>
            </View>
          )}

          {!!memberSuccess && (
            <View style={styles.successBanner}>
              <Text style={styles.successBannerText}>
                {memberSuccess}
              </Text>
            </View>
          )}

          {membersLoading ? (
            <View style={styles.memberLoading}>
              <ActivityIndicator
                size="small"
                color={colors.primary}
              />

              <Text style={styles.muted}>
                Loading members...
              </Text>
            </View>
          ) : members.length === 0 ? (
            <View style={styles.emptyMembers}>
              <View style={styles.emptyIconSmall}>
                <Text style={styles.emptyIconSmallText}>◈</Text>
              </View>

              <Text style={styles.emptyTitle}>
                No members yet
              </Text>

              <Text style={styles.muted}>
                No developers have been assigned to this project yet.
              </Text>
            </View>
          ) : (
            <View style={styles.memberList}>
              {members.map((member) => {
                const displayName =
                  member.user?.full_name ||
                  member.user?.name ||
                  member.user?.email ||
                  'Unknown user';

                return (
                  <View key={member.id} style={styles.memberRow}>
                    <View style={styles.avatar}>
                      <Text style={styles.avatarText}>
                        {displayName.charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.memberInfo}>
                      <Text style={styles.memberName}>
                        {member.user?.full_name ||
                          member.user?.name ||
                          'Unknown user'}
                      </Text>

                      <Text style={styles.memberEmail}>
                        {member.user?.email ||
                          'No email available'}
                      </Text>
                    </View>

                    <View style={styles.memberRoleBadge}>
                      <Text style={styles.memberRoleText}>
                        Developer
                      </Text>
                    </View>

                    {canManage && (
                      <Pressable
                        style={styles.removeButton}
                        onPress={() =>
                          handleRemoveMember(member.user_id)
                        }
                        disabled={memberActionId !== null}
                      >
                        <Text style={styles.removeButtonText}>
                          {memberActionId === member.user_id
                            ? 'Removing...'
                            : 'Remove'}
                        </Text>
                      </Pressable>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {/* Add developers */}
          {canManage && !editing && (
            <View style={styles.addMembersSection}>
              <View style={styles.divider} />

              <View>
                <Text style={styles.addMembersTitle}>
                  Add developers
                </Text>

                <Text style={styles.sectionSubtitle}>
                  Add an existing developer account directly to this
                  project. If they are not already in this workspace,
                  Orbit will add them automatically.
                </Text>
              </View>

              <View style={styles.addMemberForm}>
                <TextInput
                  value={memberEmail}
                  onChangeText={(value) => {
                    setMemberEmail(value);
                    setMemberError('');
                    setMemberSuccess('');
                  }}
                  placeholder="developer@example.com"
                  placeholderTextColor={colors.muted}
                  style={[styles.input, styles.emailInput]}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  editable={!addingMember}
                  onSubmitEditing={handleAddMember}
                  returnKeyType="done"
                />

                <Pressable
                  style={[
                    styles.addButton,
                    addingMember && styles.disabledButton,
                  ]}
                  onPress={handleAddMember}
                  disabled={addingMember || !memberEmail.trim()}
                >
                  {addingMember ? (
                    <ActivityIndicator
                      size="small"
                      color={colors.primary}
                    />
                  ) : (
                    <Text style={styles.addButtonText}>
                      + Add to project
                    </Text>
                  )}
                </Pressable>
              </View>

              <Text style={styles.muted}>
                Only existing, active developer accounts can be added.
              </Text>
            </View>
          )}
        </View>

        {/* Danger zone */}
        {canManage && !editing && (
          <View style={styles.dangerCard}>
            <View style={styles.dangerHeader}>
              <View style={styles.dangerIcon}>
                <Text style={styles.dangerIconText}>!</Text>
              </View>

              <View style={styles.dangerHeading}>
                <Text style={styles.dangerTitle}>
                  Danger zone
                </Text>

                <Text style={styles.dangerDescription}>
                  Permanently remove this project and its associated data.
                </Text>
              </View>
            </View>

            <View style={styles.divider} />

            {!confirmDelete ? (
              <View style={styles.dangerFooter}>
                <Text style={styles.dangerHint}>
                  This action cannot be undone.
                </Text>

                <Pressable
                  style={styles.deleteButton}
                  onPress={() => setConfirmDelete(true)}
                >
                  <Text style={styles.deleteButtonText}>
                    Delete project
                  </Text>
                </Pressable>
              </View>
            ) : (
              <View style={styles.confirmArea}>
                <Text style={styles.confirmTitle}>
                  Are you sure?
                </Text>

                <Text style={styles.dangerDescription}>
                  This will permanently delete this project.
                  You cannot reverse this action.
                </Text>

                <View style={styles.actions}>
                  <Pressable
                    style={[
                      styles.deleteButton,
                      deleting && styles.disabledButton,
                    ]}
                    onPress={handleDelete}
                    disabled={deleting}
                  >
                    {deleting ? (
                      <ActivityIndicator color="#FFFFFF" />
                    ) : (
                      <Text style={styles.deleteButtonText}>
                        Confirm deletion
                      </Text>
                    )}
                  </Pressable>

                  <Pressable
                    style={styles.secondaryButton}
                    onPress={() => setConfirmDelete(false)}
                    disabled={deleting}
                  >
                    <Text style={styles.secondaryButtonText}>
                      Cancel
                    </Text>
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

function createStyles(
  colors: ReturnType<typeof useTheme>['colors'],
  isDark: boolean,
  isWide: boolean
) {
  return StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
    },

    content: {
      width: '100%',
      maxWidth: 1200,
      alignSelf: 'center',
      padding: isWide ? 26 : 18,
      paddingBottom: 60,
      gap: 24,
    },

    center: {
      flex: 1,
      backgroundColor: colors.background,
      alignItems: 'center',
      justifyContent: 'center',
      padding: 24,
      gap: 10,
    },

    loadingIcon: {
      width: 65,
      height: 65,
      borderRadius: 20,
      backgroundColor: colors.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 5,
    },

    loadingTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '800',
    },

    muted: {
      color: colors.textSecondary,
      fontSize: 13,
      lineHeight: 20,
    },

    navigation: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 14,
    },

    backButton: {
      alignSelf: 'flex-start',
      paddingVertical: 7,
      paddingHorizontal: 2,
    },

    backButtonText: {
      color: colors.primary,
      fontSize: 13,
      fontWeight: '800',
    },

    breadcrumb: {
      color: colors.muted,
      fontSize: 12,
    },

    hero: {
      minHeight: 245,
      backgroundColor: isDark ? '#302853' : '#6955E8',
      borderRadius: 22,
      padding: 30,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      overflow: 'hidden',
    },

    heroContent: {
      flex: 1,
      zIndex: 2,
    },

    heroEyebrow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      marginBottom: 17,
    },

    heroDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#A99CFF',
    },

    heroEyebrowText: {
      color: '#D9D2FF',
      fontSize: 11,
      fontWeight: '800',
      letterSpacing: 1.5,
    },

    heroTitle: {
      color: '#FFFFFF',
      fontSize: 30,
      lineHeight: 38,
      fontWeight: '900',
      maxWidth: 520,
    },

    heroDescription: {
      color: '#E3DEFF',
      fontSize: 14,
      lineHeight: 22,
      marginTop: 10,
      maxWidth: 480,
    },

    heroMeta: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 9,
      marginTop: 20,
    },

    heroPill: {
      backgroundColor: 'rgba(255,255,255,0.15)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.2)',
      borderRadius: 20,
      paddingVertical: 7,
      paddingHorizontal: 12,
    },

    heroPillText: {
      color: '#FFFFFF',
      fontSize: 10,
      fontWeight: '800',
      letterSpacing: 0.5,
    },

    heroArtwork: {
      width: 210,
      height: 185,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 12,
    },

    heroOrbOuter: {
      width: 165,
      height: 165,
      borderRadius: 85,
      backgroundColor: 'rgba(255,255,255,0.11)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.2)',
      justifyContent: 'center',
      alignItems: 'center',
    },

    heroOrbInner: {
      width: 112,
      height: 112,
      borderRadius: 60,
      backgroundColor: 'rgba(255,255,255,0.19)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.3)',
      justifyContent: 'center',
      alignItems: 'center',
    },

    heroOrbLetter: {
      color: '#FFFFFF',
      fontSize: 67,
      fontWeight: '900',
    },

    heroSmallOrb: {
      width: 35,
      height: 35,
      borderRadius: 18,
      backgroundColor: '#A99CFF',
      position: 'absolute',
      right: 5,
      top: 8,
    },

    heroSmallOrbSecond: {
      width: 17,
      height: 17,
      borderRadius: 9,
      backgroundColor: '#D9D2FF',
      position: 'absolute',
      left: 10,
      bottom: 18,
    },

    errorBanner: {
      backgroundColor: colors.dangerLight,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 14,
    },

    errorBannerText: {
      color: colors.danger,
      fontSize: 13,
      lineHeight: 20,
      fontWeight: '600',
    },

    successBanner: {
      backgroundColor: colors.successLight,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 14,
    },

    successBannerText: {
      color: colors.success,
      fontSize: 13,
      lineHeight: 20,
      fontWeight: '600',
    },

    statsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 14,
    },

    statCard: {
      flex: 1,
      minWidth: 190,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 18,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },

    statIconPurple: {
      width: 47,
      height: 47,
      borderRadius: 14,
      backgroundColor: colors.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
    },

    statIconGreen: {
      width: 47,
      height: 47,
      borderRadius: 14,
      backgroundColor: colors.successLight,
      justifyContent: 'center',
      alignItems: 'center',
    },

    statIconText: {
      fontSize: 22,
      color: colors.primary,
      fontWeight: '800',
    },

    statInfo: {
      flex: 1,
    },

    statNumber: {
      color: colors.text,
      fontSize: 22,
      fontWeight: '900',
    },

    statLabel: {
      color: colors.textSecondary,
      fontSize: 12,
      marginTop: 4,
    },

    card: {
      backgroundColor: colors.surface,
      borderRadius: 19,
      padding: 24,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 18,
    },

    cardHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 14,
    },

    cardHeading: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
      flex: 1,
    },

    headingText: {
      flex: 1,
      gap: 4,
    },

    sectionIcon: {
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },

    sectionIconText: {
      color: colors.primary,
      fontSize: 23,
      fontWeight: '800',
    },

    sectionIconGreen: {
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: colors.successLight,
      alignItems: 'center',
      justifyContent: 'center',
    },

    sectionIconGreenText: {
      color: colors.success,
      fontSize: 23,
      fontWeight: '800',
    },

    sectionTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: '900',
    },

    sectionSubtitle: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 18,
    },

    divider: {
      height: 1,
      backgroundColor: colors.border,
      width: '100%',
    },

    editButton: {
      backgroundColor: colors.primaryLight,
      borderRadius: 10,
      paddingVertical: 10,
      paddingHorizontal: 15,
    },

    editButtonText: {
      color: colors.primary,
      fontSize: 13,
      fontWeight: '800',
    },

    infoField: {
      gap: 9,
    },

    label: {
      color: colors.textSecondary,
      fontSize: 12,
      fontWeight: '800',
      letterSpacing: 0.4,
    },

    value: {
      color: colors.text,
      fontSize: 15,
      fontWeight: '600',
      lineHeight: 22,
    },

    description: {
      color: colors.textSecondary,
      fontSize: 14,
      lineHeight: 23,
    },

    input: {
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 14,
      color: colors.text,
      backgroundColor: colors.surfaceSecondary,
    },

    textArea: {
      minHeight: 115,
    },

    actions: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'center',
      gap: 12,
      marginTop: 5,
    },

    primaryButton: {
      backgroundColor: colors.primary,
      borderRadius: 11,
      paddingVertical: 13,
      paddingHorizontal: 20,
      alignItems: 'center',
      justifyContent: 'center',
      minWidth: 125,
    },

    primaryButtonText: {
      color: '#FFFFFF',
      fontSize: 13,
      fontWeight: '800',
    },

    secondaryButton: {
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
      paddingVertical: 12,
      paddingHorizontal: 18,
      alignItems: 'center',
      justifyContent: 'center',
    },

    secondaryButtonText: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
    },

    disabledButton: {
      opacity: 0.5,
    },

    membersHeader: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 14,
    },

    refreshButton: {
      paddingVertical: 9,
      paddingHorizontal: 14,
      backgroundColor: colors.surfaceSecondary,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
    },

    refreshButtonText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: '800',
    },

    memberLoading: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      gap: 10,
      paddingVertical: 25,
    },

    memberList: {
      gap: 10,
    },

    memberRow: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 12,
      paddingVertical: 13,
      paddingHorizontal: 13,
      borderRadius: 13,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },

    avatar: {
      width: 43,
      height: 43,
      borderRadius: 15,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },

    avatarText: {
      color: colors.primary,
      fontSize: 17,
      fontWeight: '900',
    },

    memberInfo: {
      flex: 1,
      minWidth: 120,
      gap: 4,
    },

    memberName: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '800',
    },

    memberEmail: {
      color: colors.textSecondary,
      fontSize: 11,
    },

    memberRoleBadge: {
      backgroundColor: colors.successLight,
      paddingVertical: 6,
      paddingHorizontal: 10,
      borderRadius: 20,
    },

    memberRoleText: {
      color: colors.success,
      fontSize: 10,
      fontWeight: '800',
    },

    removeButton: {
      backgroundColor: colors.dangerLight,
      borderRadius: 9,
      paddingVertical: 8,
      paddingHorizontal: 12,
    },

    removeButtonText: {
      color: colors.danger,
      fontSize: 12,
      fontWeight: '800',
    },

    emptyMembers: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 25,
      gap: 10,
    },

    emptyIcon: {
      width: 58,
      height: 58,
      borderRadius: 18,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },

    emptyIconText: {
      color: colors.primary,
      fontSize: 25,
      fontWeight: '900',
    },

    emptyIconSmall: {
      width: 45,
      height: 45,
      borderRadius: 14,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },

    emptyIconSmallText: {
      color: colors.primary,
      fontSize: 21,
      fontWeight: '800',
    },

    emptyTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '800',
    },

    stateCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      padding: 30,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 14,
      minHeight: 250,
    },

    stateTitle: {
      color: colors.text,
      fontSize: 20,
      fontWeight: '900',
      textAlign: 'center',
    },

    addMembersSection: {
      marginTop: 5,
      gap: 16,
    },

    addMembersTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: '900',
      marginBottom: 5,
    },

    addMemberForm: {
      flexDirection: 'row',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 12,
    },

    emailInput: {
      flex: 1,
      minWidth: 220,
    },

    addButton: {
      backgroundColor: colors.primaryLight,
      borderRadius: 9,
      paddingVertical: 12,
      paddingHorizontal: 16,
      minHeight: 45,
      alignItems: 'center',
      justifyContent: 'center',
    },

    addButtonText: {
      color: colors.primary,
      fontSize: 12,
      fontWeight: '900',
    },

    dangerCard: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.dangerLight,
      borderRadius: 18,
      padding: 24,
      gap: 18,
    },

    dangerHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
    },

    dangerIcon: {
      width: 46,
      height: 46,
      borderRadius: 14,
      backgroundColor: colors.dangerLight,
      alignItems: 'center',
      justifyContent: 'center',
    },

    dangerIconText: {
      color: colors.danger,
      fontSize: 22,
      fontWeight: '900',
    },

    dangerHeading: {
      flex: 1,
      gap: 5,
    },

    dangerTitle: {
      color: colors.danger,
      fontSize: 17,
      fontWeight: '900',
    },

    dangerDescription: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 19,
    },

    dangerFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 12,
    },

    dangerHint: {
      color: colors.muted,
      fontSize: 12,
    },

    deleteButton: {
      backgroundColor: colors.danger,
      borderRadius: 10,
      paddingVertical: 12,
      paddingHorizontal: 17,
      alignItems: 'center',
      justifyContent: 'center',
    },

    deleteButtonText: {
      color: '#FFFFFF',
      fontSize: 12,
      fontWeight: '800',
    },

    confirmArea: {
      gap: 10,
    },

    confirmTitle: {
      color: colors.danger,
      fontSize: 16,
      fontWeight: '900',
    },
  });
}


import { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  useWindowDimensions,
  type TextProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

import {
  createWorkspace,
  fetchWorkspaces,
  type Workspace,
} from '@/services/workspacesApi';

const FONT = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  bold: 'Inter_700Bold',
};

function Text({ style, ...props }: TextProps) {
  const flattenedStyle = StyleSheet.flatten(style);
  const weight = flattenedStyle?.fontWeight;

  const fontFamily =
    weight === 'bold' ||
    weight === '700' ||
    weight === '800' ||
    weight === '900'
      ? FONT.bold
      : weight === '500' || weight === '600'
        ? FONT.medium
        : FONT.regular;

  return (
    <RNText
      {...props}
      style={[{ fontFamily }, style]}
    />
  );
}

export default function WorkspacesScreen() {
  const { user, isLoading: authLoading } = useAuth();
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isCreating, setIsCreating] = useState(false);

  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const isWide = width >= 1000;
  const styles = createStyles(colors, isDark, isWide);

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
      setError(
        'Workspace name must contain between 2 and 120 characters.'
      );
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

  const managerCount = workspaces.filter(
    (workspace) => workspace.current_user_role === 'manager'
  ).length;

  const developerCount = workspaces.filter(
    (workspace) => workspace.current_user_role === 'developer'
  ).length;

  if (authLoading) {
    return (
      <SafeAreaView style={styles.centered}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>
          Preparing your workspaces...
        </Text>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.centered}>
        <Text style={styles.pageTitle}>Sign in required</Text>
        <Text style={styles.subtitle}>
          Sign in to access your workspaces.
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
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.heroContent}>
            <View style={styles.heroEyebrow}>
              <View style={styles.heroDot} />
              <Text style={styles.heroEyebrowText}>
                YOUR WORKSPACE HUB
              </Text>
            </View>

            <Text style={styles.heroTitle}>
              Everything starts{'\n'}with a workspace.
            </Text>

            <Text style={styles.heroDescription}>
              Bring your team, projects and ideas together in
              one organized place.
            </Text>

            <Pressable
              style={styles.heroButton}
              onPress={() => {
                setSuccess('');
                setError('');
              }}
            >
              <Text style={styles.heroButtonText}>
                Manage your workspace
              </Text>
              <Text style={styles.heroButtonArrow}>→</Text>
            </Pressable>
          </View>

          <View style={styles.heroDecoration}>
            <View style={styles.heroOrbOuter}>
              <View style={styles.heroOrbInner}>
                <Text style={styles.heroOrbLetter}>O</Text>
              </View>
            </View>
            <View style={styles.heroSmallOrb} />
          </View>
        </View>

        <View style={styles.pageHeading}>
          <View>
            <Text style={styles.pageTitle}>My Workspaces</Text>
            <Text style={styles.subtitle}>
              Your teams and collaborative spaces.
            </Text>
          </View>

          <Pressable
            onPress={loadWorkspaces}
            disabled={isLoading}
            style={styles.refreshButton}
          >
            <Text style={styles.refreshText}>↻ Refresh</Text>
          </Pressable>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, styles.purpleIcon]}>
              <Text style={styles.statIconText}>▦</Text>
            </View>

            <View style={styles.statTextContainer}>
              <Text style={styles.statNumber}>
                {workspaces.length}
              </Text>
              <Text style={styles.statLabel}>
                Total workspaces
              </Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, styles.greenIcon]}>
              <Text style={styles.statIconText}>♙</Text>
            </View>

            <View style={styles.statTextContainer}>
              <Text style={styles.statNumber}>
                {managerCount}
              </Text>
              <Text style={styles.statLabel}>
                Manager access
              </Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, styles.orangeIcon]}>
              <Text style={styles.statIconText}>◇</Text>
            </View>

            <View style={styles.statTextContainer}>
              <Text style={styles.statNumber}>
                {developerCount}
              </Text>
              <Text style={styles.statLabel}>
                Developer access
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.createCard}>
          <View style={styles.createHeader}>
            <View style={styles.createIcon}>
              <Text style={styles.createIconText}>＋</Text>
            </View>

            <View style={styles.createHeadingText}>
              <Text style={styles.sectionTitle}>
                Create a workspace
              </Text>
              <Text style={styles.sectionDescription}>
                Start a new space for your team.
              </Text>
            </View>

            <View style={styles.optionalBadge}>
              <Text style={styles.optionalBadgeText}>NEW</Text>
            </View>
          </View>

          <View style={styles.formFields}>
            <View style={styles.field}>
              <Text style={styles.label}>Workspace name</Text>

              <TextInput
                style={styles.input}
                placeholder="e.g. University Project"
                placeholderTextColor={colors.muted}
                value={name}
                onChangeText={setName}
                maxLength={120}
                editable={!isCreating}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>
                Description
                <Text style={styles.optionalText}> (optional)</Text>
              </Text>

              <TextInput
                style={[styles.input, styles.descriptionInput]}
                placeholder="Tell us what this workspace is about..."
                placeholderTextColor={colors.muted}
                value={description}
                onChangeText={setDescription}
                maxLength={500}
                multiline
                textAlignVertical="top"
                editable={!isCreating}
              />
            </View>
          </View>

          <View style={styles.createFooter}>
            <Text style={styles.formHint}>
              Keep your teams and projects organized.
            </Text>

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
          </View>

          {error ? (
            <View style={styles.messageError}>
              <Text style={styles.messageText}>{error}</Text>
            </View>
          ) : null}

          {success ? (
            <View style={styles.messageSuccess}>
              <Text style={styles.messageText}>{success}</Text>
            </View>
          ) : null}
        </View>

        <View style={styles.listHeader}>
          <View>
            <Text style={styles.sectionTitle}>
              Your workspaces
            </Text>
            <Text style={styles.sectionDescription}>
              Access and manage your collaborative spaces.
            </Text>
          </View>

          <Text style={styles.workspaceCount}>
            {workspaces.length} total
          </Text>
        </View>

        {isLoading ? (
          <View style={styles.emptyContainer}>
            <ActivityIndicator
              size="large"
              color={colors.primary}
            />
            <Text style={styles.loadingText}>
              Loading workspaces...
            </Text>
          </View>
        ) : error && workspaces.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyTitle}>
              Couldn't load workspaces
            </Text>
            <Text style={styles.muted}>{error}</Text>

            <Pressable
              style={styles.primaryButton}
              onPress={loadWorkspaces}
            >
              <Text style={styles.primaryButtonText}>
                Try again
              </Text>
            </Pressable>
          </View>
        ) : workspaces.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIcon}>
              <Text style={styles.emptyIconText}>▦</Text>
            </View>

            <Text style={styles.emptyTitle}>
              Your workspace journey starts here
            </Text>

            <Text style={styles.muted}>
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
                <View style={styles.cardTop}>
                  <View style={styles.workspaceIcon}>
                    <Text style={styles.workspaceIconText}>
                      {workspace.name.charAt(0).toUpperCase()}
                    </Text>
                  </View>

                  <View style={styles.cardTitleContainer}>
                    <Text
                      style={styles.workspaceName}
                      numberOfLines={1}
                    >
                      {workspace.name}
                    </Text>

                    <Text style={styles.workspaceMeta}>
                      Workspace #{workspace.id}
                    </Text>
                  </View>

                  <View style={styles.cardArrow}>
                    <Text style={styles.arrowText}>↗</Text>
                  </View>
                </View>

                <Text
                  style={styles.workspaceDescription}
                  numberOfLines={2}
                >
                  {workspace.description ||
                    'No description provided.'}
                </Text>

                <View style={styles.cardDivider} />

                <View style={styles.workspaceFooter}>
                  <View style={styles.roleSection}>
                    <View
                      style={[
                        styles.roleDot,
                        workspace.current_user_role === 'manager'
                          ? styles.managerDot
                          : workspace.current_user_role === 'admin'
                            ? styles.adminDot
                            : styles.developerDot,
                      ]}
                    />

                    <Text style={styles.roleLabel}>
                      {workspace.current_user_role}
                    </Text>
                  </View>

                  <Text style={styles.openText}>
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

function createStyles(
  colors: ReturnType<typeof useTheme>['colors'],
  isDark: boolean,
  isWide: boolean
) {
  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },

    container: {
      width: '100%',
      maxWidth: 1200,
      alignSelf: 'center',
      padding: 26,
      paddingBottom: 60,
      gap: 28,
    },

    centered: {
      flex: 1,
      backgroundColor: colors.background,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 24,
    },

    hero: {
      backgroundColor: isDark ? '#302853' : '#6955E8',
      borderRadius: 22,
      padding: 30,
      minHeight: 235,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      overflow: 'hidden',
      position: 'relative',
    },

    heroContent: {
      flex: 1,
      zIndex: 2,
    },

    heroEyebrow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      marginBottom: 18,
    },

    heroDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      backgroundColor: '#A99CFF',
    },

    heroEyebrowText: {
      color: '#D9D2FF',
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 1.5,
    },

    heroTitle: {
      color: '#FFFFFF',
      fontSize: 28,
      lineHeight: 38,
      fontWeight: '700',
      maxWidth: 440,
    },

    heroDescription: {
      color: '#E3DEFF',
      fontSize: 12,
      lineHeight: 20,
      marginTop: 10,
      maxWidth: 440,
    },

    heroButton: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
      backgroundColor: '#FFFFFF',
      paddingVertical: 12,
      paddingHorizontal: 17,
      borderRadius: 11,
      marginTop: 22,
    },

    heroButtonText: {
      color: '#5743D5',
      fontSize: 11,
      fontWeight: '700',
    },

    heroButtonArrow: {
      color: '#5743D5',
      fontSize: 17,
      fontWeight: '700',
    },

    heroDecoration: {
      width: 230,
      height: 190,
      alignItems: 'center',
      justifyContent: 'center',
    },

    heroOrbOuter: {
      width: 175,
      height: 175,
      borderRadius: 90,
      backgroundColor: 'rgba(255,255,255,0.10)',
      alignItems: 'center',
      justifyContent: 'center',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.18)',
    },

    heroOrbInner: {
      width: 120,
      height: 120,
      borderRadius: 60,
      backgroundColor: 'rgba(255,255,255,0.18)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.3)',
      alignItems: 'center',
      justifyContent: 'center',
    },

    heroOrbLetter: {
      color: '#FFFFFF',
      fontSize: 75,
      fontWeight: '700',
    },

    heroSmallOrb: {
      width: 35,
      height: 35,
      borderRadius: 18,
      backgroundColor: '#A99CFF',
      position: 'absolute',
      right: 12,
      top: 12,
    },

    pageHeading: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 12,
    },

    pageTitle: {
      color: colors.text,
      fontSize: 28,
      fontWeight: '700',
      letterSpacing: -0.6,
    },

    subtitle: {
      color: colors.textSecondary,
      fontSize: 11,
      marginTop: 6,
    },

    refreshButton: {
      paddingVertical: 10,
      paddingHorizontal: 16,
      borderRadius: 11,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },

    refreshText: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: '500',
    },

    statsRow: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 14,
    },

    statCard: {
      flex: 1,
      minWidth: 175,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 18,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 14,
    },

    statIcon: {
      width: 47,
      height: 47,
      borderRadius: 14,
      alignItems: 'center',
      justifyContent: 'center',
    },

    purpleIcon: {
      backgroundColor: colors.primaryLight,
    },

    greenIcon: {
      backgroundColor: colors.successLight,
    },

    orangeIcon: {
      backgroundColor: colors.warningLight,
    },

    statIconText: {
      fontSize: 22,
      fontWeight: '700',
      color: colors.primary,
    },

    statTextContainer: {
      flex: 1,
    },

    statNumber: {
      fontSize: 29,
      fontWeight: '700',
      color: colors.text,
      letterSpacing: -0.8,
    },

    statLabel: {
      fontSize: 11,
      color: colors.textSecondary,
      marginTop: 3,
    },

    createCard: {
      backgroundColor: colors.surface,
      borderRadius: 19,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 24,
    },

    createHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 24,
      gap: 13,
    },

    createIcon: {
      width: 48,
      height: 48,
      borderRadius: 15,
      backgroundColor: colors.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
    },

    createIconText: {
      color: colors.primary,
      fontSize: 27,
      fontWeight: '700',
    },

    createHeadingText: {
      flex: 1,
    },

    sectionTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: '700',
    },

    sectionDescription: {
      color: colors.textSecondary,
      fontSize: 11,
      marginTop: 5,
    },

    optionalBadge: {
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 20,
    },

    optionalBadgeText: {
      color: colors.primary,
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 1,
    },

    formFields: {
      flexDirection: isWide ? 'row' : 'column',
      gap: 18,
    },

    field: {
      flex: 1,
      gap: 9,
    },

    label: {
      fontSize: 11,
      fontWeight: '500',
      color: colors.text,
    },

    optionalText: {
      color: colors.muted,
      fontWeight: '400',
    },

    input: {
      fontFamily: FONT.regular,
      minHeight: 48,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
      paddingHorizontal: 14,
      paddingVertical: 12,
      fontSize: 12,
      color: colors.text,
      backgroundColor: colors.surfaceSecondary,
    },

    descriptionInput: {
      minHeight: 90,
    },

    createFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 14,
      marginTop: 20,
    },

    formHint: {
      fontSize: 10,
      color: colors.muted,
    },

    primaryButton: {
      backgroundColor: colors.primary,
      borderRadius: 11,
      paddingVertical: 13,
      paddingHorizontal: 20,
      alignItems: 'center',
      justifyContent: 'center',
    },

    disabledButton: {
      opacity: 0.6,
    },

    primaryButtonText: {
      color: '#FFFFFF',
      fontSize: 11,
      fontWeight: '700',
    },

    messageError: {
      marginTop: 16,
      backgroundColor: colors.dangerLight,
      borderRadius: 10,
      padding: 12,
    },

    messageSuccess: {
      marginTop: 16,
      backgroundColor: colors.successLight,
      borderRadius: 10,
      padding: 12,
    },

    messageText: {
      color: colors.text,
      fontSize: 10,
      lineHeight: 17,
    },

    listHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 12,
    },

    workspaceCount: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: '500',
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 20,
    },

    workspaceList: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 16,
    },

    workspaceCard: {
      width: isWide ? '48.8%' : '100%',
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 17,
      padding: 19,
    },

    workspaceCardPressed: {
      backgroundColor: colors.surfaceSecondary,
      borderColor: colors.primary,
      opacity: 0.9,
    },

    cardTop: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
    },

    workspaceIcon: {
      width: 49,
      height: 49,
      borderRadius: 15,
      backgroundColor: colors.primaryLight,
      justifyContent: 'center',
      alignItems: 'center',
    },

    workspaceIconText: {
      fontSize: 21,
      fontWeight: '700',
      color: colors.primary,
    },

    cardTitleContainer: {
      flex: 1,
    },

    workspaceName: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
    },

    workspaceMeta: {
      fontSize: 10,
      color: colors.muted,
      marginTop: 5,
    },

    cardArrow: {
      width: 34,
      height: 34,
      borderRadius: 11,
      backgroundColor: colors.surfaceSecondary,
      justifyContent: 'center',
      alignItems: 'center',
    },

    arrowText: {
      color: colors.primary,
      fontSize: 19,
      fontWeight: '700',
    },

    workspaceDescription: {
      marginTop: 17,
      fontSize: 10,
      lineHeight: 17,
      color: colors.textSecondary,
      minHeight: 40,
    },

    cardDivider: {
      height: 1,
      backgroundColor: colors.border,
      marginTop: 17,
      marginBottom: 14,
    },

    workspaceFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
    },

    roleSection: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },

    roleDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },

    managerDot: {
      backgroundColor: colors.primary,
    },

    adminDot: {
      backgroundColor: '#A78BFA',
    },

    developerDot: {
      backgroundColor: colors.success,
    },

    roleLabel: {
      fontSize: 10,
      fontWeight: '500',
      color: colors.textSecondary,
      textTransform: 'capitalize',
    },

    openText: {
      fontSize: 10,
      fontWeight: '500',
      color: colors.primary,
    },

    emptyContainer: {
      minHeight: 220,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 28,
      gap: 12,
    },

    emptyIcon: {
      width: 58,
      height: 58,
      borderRadius: 18,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },

    emptyIconText: {
      fontSize: 27,
      color: colors.primary,
    },

    emptyTitle: {
      fontSize: 13,
      fontWeight: '700',
      color: colors.text,
      textAlign: 'center',
    },

    muted: {
      fontSize: 10,
      color: colors.textSecondary,
      textAlign: 'center',
      lineHeight: 17,
    },

    loadingText: {
      color: colors.textSecondary,
      fontSize: 10,
      marginTop: 8,
    },
  });
}

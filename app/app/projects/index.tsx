
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  View,
  useWindowDimensions,
  type TextProps,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';

import { useTheme } from '@/context/ThemeContext';
import { fetchWorkspaces } from '@/services/workspacesApi';
import {
  fetchWorkspaceProjects,
  type Project,
} from '@/services/projectsApi';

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

  return <RNText {...props} style={[{ fontFamily }, style]} />;
}

interface WorkspaceProjects {
  workspaceId: number;
  workspaceName: string;
  projects: Project[];
}

export default function ProjectsScreen() {
  const { colors, isDark } = useTheme();
  const { width } = useWindowDimensions();

  const [groups, setGroups] = useState<WorkspaceProjects[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const isWide = width >= 1000;
  const styles = useMemo(
    () => createStyles(colors, isDark, isWide),
    [colors, isDark, isWide]
  );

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

  const totalProjects = useMemo(
    () =>
      groups.reduce(
        (total, group) => total + group.projects.length,
        0
      ),
    [groups]
  );

  const workspacesWithProjects = useMemo(
    () => groups.filter((group) => group.projects.length > 0).length,
    [groups]
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.heroContent}>
            <View style={styles.heroEyebrow}>
              <View style={styles.heroDot} />
              <Text style={styles.heroEyebrowText}>
                PROJECT OVERVIEW
              </Text>
            </View>

            <Text style={styles.heroTitle}>
              Make great things{'\n'}happen together.
            </Text>

            <Text style={styles.heroDescription}>
              Keep track of your team's projects and bring every
              workspace's work into focus.
            </Text>

            <Pressable
              style={styles.heroButton}
              onPress={() => router.push('/workspaces')}
            >
              <Text style={styles.heroButtonText}>
                Explore workspaces
              </Text>
              <Text style={styles.heroButtonArrow}>→</Text>
            </Pressable>
          </View>

          <View style={styles.heroArtwork}>
            <View style={styles.artworkBack}>
              <View style={styles.artworkLine} />
              <View style={styles.artworkLineShort} />
              <View style={styles.artworkLine} />
              <View style={styles.artworkLineMedium} />
            </View>

            <View style={styles.artworkFront}>
              <View style={styles.artworkHeader}>
                <View style={styles.artworkHeaderDot} />
                <View style={styles.artworkHeaderLine} />
              </View>

              <View style={styles.artworkTask}>
                <View style={styles.artworkTaskIcon} />
                <View style={styles.artworkTaskLines}>
                  <View style={styles.artworkTaskLine} />
                  <View style={styles.artworkTaskLineShort} />
                </View>
              </View>

              <View style={styles.artworkTask}>
                <View style={styles.artworkTaskIconSecond} />
                <View style={styles.artworkTaskLines}>
                  <View style={styles.artworkTaskLine} />
                  <View style={styles.artworkTaskLineShort} />
                </View>
              </View>

              <View style={styles.artworkProgress}>
                <View style={styles.artworkProgressFill} />
              </View>
            </View>

            <View style={styles.artworkFloating}>
              <Text style={styles.artworkFloatingText}>✦</Text>
            </View>
          </View>
        </View>

        <View style={styles.headingRow}>
          <View>
            <Text style={styles.pageTitle}>Projects</Text>
            <Text style={styles.pageSubtitle}>
              An overview of everything happening across your workspaces.
            </Text>
          </View>

          <Pressable
            style={styles.refreshButton}
            onPress={loadProjects}
            disabled={loading}
          >
            <Text style={styles.refreshText}>↻ Refresh</Text>
          </Pressable>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <View style={[styles.statIcon, styles.purpleIcon]}>
              <Text style={styles.statIconText}>▦</Text>
            </View>
            <View style={styles.statInfo}>
              <Text style={styles.statNumber}>{totalProjects}</Text>
              <Text style={styles.statLabel}>Total projects</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, styles.greenIcon]}>
              <Text style={styles.statIconText}>◈</Text>
            </View>
            <View style={styles.statInfo}>
              <Text style={styles.statNumber}>
                {workspacesWithProjects}
              </Text>
              <Text style={styles.statLabel}>Active workspaces</Text>
            </View>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.statIcon, styles.orangeIcon]}>
              <Text style={styles.statIconText}>◇</Text>
            </View>
            <View style={styles.statInfo}>
              <Text style={styles.statNumber}>{groups.length}</Text>
              <Text style={styles.statLabel}>Total workspaces</Text>
            </View>
          </View>
        </View>

        <View style={styles.listHeading}>
          <View>
            <Text style={styles.sectionTitle}>All projects</Text>
            <Text style={styles.sectionSubtitle}>
              Projects organized by workspace.
            </Text>
          </View>

          {!loading && !error && (
            <View style={styles.totalBadge}>
              <Text style={styles.totalBadgeText}>
                {totalProjects} projects
              </Text>
            </View>
          )}
        </View>

        {loading ? (
          <View style={styles.stateCard}>
            <ActivityIndicator
              size="large"
              color={colors.primary}
            />
            <Text style={styles.stateText}>
              Gathering your projects...
            </Text>
          </View>
        ) : error ? (
          <View style={styles.stateCard}>
            <View style={styles.stateIcon}>
              <Text style={styles.stateIconText}>!</Text>
            </View>

            <Text style={styles.stateTitle}>
              Couldn't load projects
            </Text>
            <Text style={styles.stateText}>{error}</Text>

            <Pressable
              style={styles.primaryButton}
              onPress={loadProjects}
            >
              <Text style={styles.primaryButtonText}>Try again</Text>
            </Pressable>
          </View>
        ) : groups.length === 0 ? (
          <View style={styles.stateCard}>
            <View style={styles.stateIcon}>
              <Text style={styles.stateIconText}>▦</Text>
            </View>

            <Text style={styles.stateTitle}>No workspaces yet</Text>
            <Text style={styles.stateText}>
              Create a workspace first, then start adding projects.
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={() => router.push('/workspaces')}
            >
              <Text style={styles.primaryButtonText}>
                Go to workspaces →
              </Text>
            </Pressable>
          </View>
        ) : totalProjects === 0 ? (
          <View style={styles.stateCard}>
            <View style={styles.stateIcon}>
              <Text style={styles.stateIconText}>✦</Text>
            </View>

            <Text style={styles.stateTitle}>
              Your projects will live here
            </Text>
            <Text style={styles.stateText}>
              You have workspaces, but no projects have been created yet.
            </Text>

            <Pressable
              style={styles.primaryButton}
              onPress={() => router.push('/workspaces')}
            >
              <Text style={styles.primaryButtonText}>
                Explore workspaces →
              </Text>
            </Pressable>
          </View>
        ) : (
          <View style={styles.workspaceSections}>
            {groups.map((group, index) => (
              <View
                key={group.workspaceId}
                style={styles.workspaceSection}
              >
                <View style={styles.workspaceSectionHeader}>
                  <View style={styles.workspaceIdentity}>
                    <View
                      style={[
                        styles.workspaceAvatar,
                        index % 3 === 1 && styles.workspaceAvatarAlt,
                        index % 3 === 2 && styles.workspaceAvatarThird,
                      ]}
                    >
                      <Text style={styles.workspaceAvatarText}>
                        {group.workspaceName.charAt(0).toUpperCase()}
                      </Text>
                    </View>

                    <View style={styles.workspaceHeadingText}>
                      <Text style={styles.workspaceName}>
                        {group.workspaceName}
                      </Text>
                      <Text style={styles.workspaceMeta}>
                        {group.projects.length}{' '}
                        {group.projects.length === 1
                          ? 'project'
                          : 'projects'}
                      </Text>
                    </View>
                  </View>

                  <Pressable
                    style={styles.viewWorkspaceButton}
                    onPress={() =>
                      router.push(`/workspaces/${group.workspaceId}`)
                    }
                  >
                    <Text style={styles.viewWorkspaceText}>
                      View workspace →
                    </Text>
                  </Pressable>
                </View>

                {group.projects.length === 0 ? (
                  <View style={styles.emptyWorkspace}>
                    <Text style={styles.emptyWorkspaceText}>
                      No projects in this workspace yet.
                    </Text>

                    <Pressable
                      onPress={() =>
                        router.push(`/workspaces/${group.workspaceId}`)
                      }
                    >
                      <Text style={styles.emptyWorkspaceLink}>
                        Open workspace →
                      </Text>
                    </Pressable>
                  </View>
                ) : (
                  <View style={styles.projectGrid}>
                    {group.projects.map((project, projectIndex) => (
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
                        <View style={styles.projectCardTop}>
                          <View
                            style={[
                              styles.projectAccent,
                              projectIndex % 3 === 1 &&
                                styles.projectAccentGreen,
                              projectIndex % 3 === 2 &&
                                styles.projectAccentOrange,
                            ]}
                          />

                          <View style={styles.projectArrow}>
                            <Text style={styles.projectArrowText}>
                              ↗
                            </Text>
                          </View>
                        </View>

                        <Text
                          style={styles.projectName}
                          numberOfLines={2}
                        >
                          {project.name}
                        </Text>

                        <Text
                          style={styles.projectDescription}
                          numberOfLines={3}
                        >
                          {project.description?.trim() ||
                            'No description provided.'}
                        </Text>

                        <View style={styles.projectCardFooter}>
                          <View style={styles.projectLabel}>
                            <View style={styles.projectLabelDot} />
                            <Text style={styles.projectLabelText}>
                              PROJECT
                            </Text>
                          </View>

                          <Text style={styles.openProjectText}>
                            Open project →
                          </Text>
                        </View>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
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

    hero: {
      minHeight: 245,
      borderRadius: 22,
      backgroundColor: isDark ? '#302853' : '#6955E8',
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
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 1.5,
    },

    heroTitle: {
      color: '#FFFFFF',
      fontSize: 28,
      lineHeight: 38,
      fontWeight: '700',
    },

    heroDescription: {
      color: '#E3DEFF',
      fontSize: 12,
      lineHeight: 20,
      marginTop: 10,
      maxWidth: 460,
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

    heroArtwork: {
      width: 230,
      height: 190,
      alignItems: 'center',
      justifyContent: 'center',
      marginLeft: 12,
    },

    artworkBack: {
      position: 'absolute',
      width: 135,
      height: 150,
      borderRadius: 17,
      backgroundColor: 'rgba(255,255,255,0.12)',
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.18)',
      right: 4,
      top: 7,
      padding: 17,
      gap: 13,
      transform: [{ rotate: '9deg' }],
    },

    artworkLine: {
      width: '100%',
      height: 6,
      borderRadius: 5,
      backgroundColor: 'rgba(255,255,255,0.4)',
    },

    artworkLineShort: {
      width: '55%',
      height: 6,
      borderRadius: 5,
      backgroundColor: 'rgba(255,255,255,0.25)',
    },

    artworkLineMedium: {
      width: '75%',
      height: 6,
      borderRadius: 5,
      backgroundColor: 'rgba(255,255,255,0.25)',
    },

    artworkFront: {
      width: 175,
      height: 150,
      borderRadius: 17,
      backgroundColor: '#FFFFFF',
      padding: 14,
      gap: 12,
      transform: [{ rotate: '-5deg' }],
      shadowColor: '#1E164A',
      shadowOpacity: 0.2,
      shadowRadius: 18,
      shadowOffset: { width: 0, height: 8 },
      elevation: 8,
    },

    artworkHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
      marginBottom: 3,
    },

    artworkHeaderDot: {
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: '#8978F5',
    },

    artworkHeaderLine: {
      width: 75,
      height: 6,
      borderRadius: 4,
      backgroundColor: '#E7E4F4',
    },

    artworkTask: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },

    artworkTaskIcon: {
      width: 25,
      height: 25,
      borderRadius: 8,
      backgroundColor: '#EFECFF',
    },

    artworkTaskIconSecond: {
      width: 25,
      height: 25,
      borderRadius: 8,
      backgroundColor: '#E5F6EF',
    },

    artworkTaskLines: {
      flex: 1,
      gap: 6,
    },

    artworkTaskLine: {
      width: '90%',
      height: 6,
      borderRadius: 4,
      backgroundColor: '#DAD7E8',
    },

    artworkTaskLineShort: {
      width: '55%',
      height: 5,
      borderRadius: 4,
      backgroundColor: '#EEEAF5',
    },

    artworkProgress: {
      height: 7,
      borderRadius: 5,
      backgroundColor: '#EFECFF',
      overflow: 'hidden',
      marginTop: 2,
    },

    artworkProgressFill: {
      width: '68%',
      height: '100%',
      borderRadius: 5,
      backgroundColor: '#8978F5',
    },

    artworkFloating: {
      position: 'absolute',
      right: 0,
      bottom: 7,
      width: 40,
      height: 40,
      borderRadius: 14,
      backgroundColor: '#A99CFF',
      alignItems: 'center',
      justifyContent: 'center',
      transform: [{ rotate: '12deg' }],
    },

    artworkFloatingText: {
      color: '#FFFFFF',
      fontSize: 22,
      fontWeight: '700',
    },

    headingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 12,
    },

    pageTitle: {
      fontSize: 28,
      fontWeight: '700',
      color: colors.text,
      letterSpacing: -0.6,
    },

    pageSubtitle: {
      color: colors.textSecondary,
      fontSize: 11,
      lineHeight: 18,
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

    statInfo: {
      flex: 1,
    },

    statNumber: {
      fontSize: 29,
      fontWeight: '700',
      letterSpacing: -0.8,
      color: colors.text,
    },

    statLabel: {
      fontSize: 11,
      fontWeight: '400',
      color: colors.textSecondary,
      marginTop: 3,
    },

    listHeading: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      flexWrap: 'wrap',
      gap: 12,
    },

    sectionTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: '700',
      letterSpacing: -0.3,
    },

    sectionSubtitle: {
      color: colors.textSecondary,
      fontSize: 11,
      marginTop: 5,
    },

    totalBadge: {
      backgroundColor: colors.primaryLight,
      paddingHorizontal: 12,
      paddingVertical: 7,
      borderRadius: 20,
    },

    totalBadgeText: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: '500',
    },

    workspaceSections: {
      gap: 26,
    },

    workspaceSection: {
      gap: 15,
    },

    workspaceSectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      flexWrap: 'wrap',
      gap: 12,
      paddingBottom: 13,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    workspaceIdentity: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
    },

    workspaceAvatar: {
      width: 44,
      height: 44,
      borderRadius: 14,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },

    workspaceAvatarAlt: {
      backgroundColor: colors.successLight,
    },

    workspaceAvatarThird: {
      backgroundColor: colors.warningLight,
    },

    workspaceAvatarText: {
      color: colors.primary,
      fontSize: 19,
      fontWeight: '700',
    },

    workspaceHeadingText: {
      gap: 4,
    },

    workspaceName: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
    },

    workspaceMeta: {
      color: colors.muted,
      fontSize: 10,
    },

    viewWorkspaceButton: {
      paddingVertical: 8,
      paddingHorizontal: 12,
      borderRadius: 9,
      backgroundColor: colors.surfaceSecondary,
    },

    viewWorkspaceText: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: '500',
    },

    projectGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 15,
    },

    projectCard: {
      width: isWide ? '48.8%' : '100%',
      minHeight: 205,
      padding: 19,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: 'space-between',
    },

    projectCardPressed: {
      backgroundColor: colors.surfaceSecondary,
      borderColor: colors.primary,
      opacity: 0.9,
    },

    projectCardTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16,
    },

    projectAccent: {
      width: 38,
      height: 5,
      borderRadius: 4,
      backgroundColor: colors.primary,
    },

    projectAccentGreen: {
      backgroundColor: colors.success,
    },

    projectAccentOrange: {
      backgroundColor: colors.warning,
    },

    projectArrow: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: colors.surfaceSecondary,
      alignItems: 'center',
      justifyContent: 'center',
    },

    projectArrowText: {
      color: colors.primary,
      fontSize: 18,
      fontWeight: '700',
    },

    projectName: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
      lineHeight: 19,
    },

    projectDescription: {
      color: colors.textSecondary,
      fontSize: 10,
      lineHeight: 16,
      marginTop: 8,
      minHeight: 40,
    },

    projectCardFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      marginTop: 17,
      paddingTop: 13,
    },

    projectLabel: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },

    projectLabelDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.primary,
    },

    projectLabelText: {
      color: colors.muted,
      fontSize: 9,
      fontWeight: '700',
      letterSpacing: 1,
    },

    openProjectText: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: '500',
    },

    emptyWorkspace: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 20,
      gap: 10,
    },

    emptyWorkspaceText: {
      color: colors.textSecondary,
      fontSize: 10,
    },

    emptyWorkspaceLink: {
      color: colors.primary,
      fontSize: 10,
      fontWeight: '500',
    },

    stateCard: {
      minHeight: 230,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      justifyContent: 'center',
      alignItems: 'center',
      padding: 28,
      gap: 12,
    },

    stateIcon: {
      width: 58,
      height: 58,
      borderRadius: 18,
      backgroundColor: colors.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 4,
    },

    stateIconText: {
      fontSize: 25,
      fontWeight: '700',
      color: colors.primary,
    },

    stateTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: '700',
      textAlign: 'center',
    },

    stateText: {
      color: colors.textSecondary,
      fontSize: 10,
      lineHeight: 16,
      textAlign: 'center',
    },

    primaryButton: {
      backgroundColor: colors.primary,
      borderRadius: 11,
      paddingVertical: 12,
      paddingHorizontal: 18,
      marginTop: 5,
    },

    primaryButtonText: {
      color: '#FFFFFF',
      fontSize: 11,
      fontWeight: '500',
    },
  });
}

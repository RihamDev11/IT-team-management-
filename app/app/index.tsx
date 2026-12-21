
import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Link, router } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { fetchHealth } from '@/services/api';
import {
  fetchWorkspaces,
  type Workspace,
} from '@/services/workspacesApi';

type HealthStatus = 'loading' | 'online' | 'offline';
type TaskStatus = 'To do' | 'In progress' | 'Done';

const FONT = {
  regular: 'Lato_400Regular',
  medium: 'Lato_700Bold',
  bold: 'Lato_900Black',
};

const COLORS = {
  blue: '#4D49F5',
  blueDark: '#3934D9',
  blueSoft: '#EFEEFF',
  teal: '#35B49E',
  tealSoft: '#E6F8F4',
  orange: '#E8A044',
  red: '#E66C79',
};

const DEVELOPER_TASKS: {
  id: number;
  title: string;
  project: string;
  priority: string;
  status: TaskStatus;
}[] = [
  {
    id: 1,
    title: 'Fix onboarding layout on iOS',
    project: 'Mobile App Redesign',
    priority: 'High',
    status: 'In progress',
  },
  {
    id: 2,
    title: 'Update notification preferences',
    project: 'Mobile App Redesign',
    priority: 'Medium',
    status: 'To do',
  },
  {
    id: 3,
    title: 'Create reusable button component',
    project: 'Orbit Platform',
    priority: 'Low',
    status: 'Done',
  },
  {
    id: 4,
    title: 'Connect authentication endpoint',
    project: 'Orbit Platform',
    priority: 'High',
    status: 'To do',
  },
  {
    id: 5,
    title: 'Improve dashboard responsiveness',
    project: 'Orbit Platform',
    priority: 'Medium',
    status: 'In progress',
  },
  {
    id: 6,
    title: 'Fix form validation',
    project: 'Mobile App Redesign',
    priority: 'Low',
    status: 'Done',
  },
];

export default function HomeScreen() {
  const { user, isLoading, logout } = useAuth();
  const { isDark, setPreference } = useTheme();
  const { width } = useWindowDimensions();

  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const [healthStatus, setHealthStatus] =
    useState<HealthStatus>('loading');

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWorkspace, setSelectedWorkspace] =
    useState<Workspace | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspacePickerOpen, setWorkspacePickerOpen] = useState(false);

  const isDesktop = width >= 1050;
  const isTablet = width >= 680;

  const firstName = user?.full_name?.split(' ')[0] ?? '';

  const isAdmin = user?.role?.toLowerCase() === 'admin';
  const isManager = user?.role?.toLowerCase() === 'manager';
  const isDeveloper = user?.role?.toLowerCase() === 'developer';

  useEffect(() => {
    if (!isLoading && isAdmin) {
      router.replace('/admin');
    }
  }, [isLoading, isAdmin]);

  const loadWorkspaces = useCallback(async () => {
    if (!user) {
      setWorkspaces([]);
      setSelectedWorkspace(null);
      setWorkspaceLoading(false);
      setWorkspaceError(null);
      return;
    }

    setWorkspaceLoading(true);
    setWorkspaceError(null);

    try {
      const response = await fetchWorkspaces();
      const items = response.items ?? [];

      setWorkspaces(items);

      setSelectedWorkspace((current) => {
        if (current) {
          const matchingWorkspace = items.find(
            (workspace) => workspace.id === current.id
          );

          if (matchingWorkspace) {
            return matchingWorkspace;
          }
        }

        return items[0] ?? null;
      });
    } catch (error) {
      console.error('Failed to load workspaces:', error);

      setWorkspaceError(
        'Unable to load workspaces. Please check your connection and try again.'
      );
    } finally {
      setWorkspaceLoading(false);
    }
  }, [Boolean(user)]);

  useEffect(() => {
    loadWorkspaces();
  }, [loadWorkspaces]);

  const selectWorkspace = useCallback((workspace: Workspace) => {
    setSelectedWorkspace(workspace);
    setWorkspacePickerOpen(false);
  }, []);

  const toggleTheme = useCallback(() => {
    setPreference(isDark ? 'light' : 'dark');
  }, [isDark, setPreference]);

  const checkBackend = useCallback(async () => {
    setHealthStatus('loading');

    try {
      await fetchHealth();
      setHealthStatus('online');
    } catch {
      setHealthStatus('offline');
    }
  }, []);

  useEffect(() => {
    checkBackend();
  }, [checkBackend]);

  if (isLoading || isAdmin) {
    return (
      <View style={styles.loadingScreen}>
        <ActivityIndicator size="large" color={COLORS.blue} />
      </View>
    );
  }

  if (!user) {
    return (
      <SafeAreaView style={styles.authScreen}>
        <View style={styles.authCard}>
          <Text style={styles.brandName}>orbit</Text>

          <Text style={styles.authTitle}>
            Your work, beautifully organized.
          </Text>

          <Text style={styles.authDescription}>
            Plan projects, track progress, and bring your team together
            in one place.
          </Text>

          <Link href="/login" asChild>
            <Pressable style={styles.primaryButton}>
              <Text style={styles.primaryButtonText}>Sign in</Text>
            </Pressable>
          </Link>

          <Link href="/register" asChild>
            <Pressable style={styles.secondaryButton}>
              <Text style={styles.secondaryButtonText}>
                Create an account
              </Text>
            </Pressable>
          </Link>

          <BackendStatus status={healthStatus} />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.app}>
        {isDesktop && (
          <View style={styles.sidebar}>
            <View style={styles.brand}>
              <Text style={styles.brandName}>orbit.</Text>
            </View>

            <WorkspacePicker
              workspaces={workspaces}
              selectedWorkspace={selectedWorkspace}
              loading={workspaceLoading}
              error={workspaceError}
              isOpen={workspacePickerOpen}
              onToggle={() =>
                setWorkspacePickerOpen((current) => !current)
              }
              onSelect={selectWorkspace}
              onRetry={loadWorkspaces}
            />

            {isManager ? (
              <>
                <Text style={styles.navLabel}>MANAGEMENT</Text>

                <NavItem label="Dashboard" icon="◫" active />

                <NavItem
                  label="Projects"
                  icon="▣"
                  onPress={() => router.push('/projects')}
                />

                <NavItem label="All Tasks" icon="☷" />
                <NavItem label="Sprints" icon="◷" />

                <Text style={[styles.navLabel, styles.navLabelSecond]}>
                  TEAM
                </Text>

                <NavItem label="GitHub Activity" icon="⌘" />
                <NavItem label="Members" icon="♧" />
              </>
            ) : (
              <>
                <Text style={styles.navLabel}>MY WORK</Text>

                <NavItem label="My Tasks" icon="☷" active />
                <NavItem label="My Sprint" icon="◷" />
                <NavItem label="Notifications" icon="♧" />
              </>
            )}

            <View style={styles.sidebarBottom}>
              <View style={styles.sidebarHelp}>
                <Text style={styles.helpTitle}>Need a hand?</Text>
                <Text style={styles.helpDescription}>
                  Keep your work moving.
                </Text>
              </View>

              <Pressable onPress={logout} style={styles.signOutButton}>
                <Text style={styles.signOutIcon}>↪</Text>
                <Text style={styles.logoutText}>Sign out</Text>
              </Pressable>
            </View>
          </View>
        )}

        <View style={styles.main}>
          <View style={styles.topBar}>
            <View style={styles.breadcrumbs}>
              <Text style={styles.breadcrumbMuted}>
                {selectedWorkspace?.name ?? 'Workspace'}
              </Text>

              <Text style={styles.breadcrumbSeparator}>/</Text>

              <Text style={styles.breadcrumbCurrent}>
                {isManager ? 'Dashboard' : 'My Tasks'}
              </Text>
            </View>

            <View style={styles.topActions}>
              {isTablet && (
                <View style={styles.searchBox}>
                  <Text style={styles.searchIcon}>⌕</Text>
                  <Text style={styles.searchText}>
                    Search anything...
                  </Text>
                  <Text style={styles.searchShortcut}>⌘ K</Text>
                </View>
              )}

              {isDesktop && (
                <Pressable
                  onPress={toggleTheme}
                  style={({ pressed }) => [
                    styles.topIconButton,
                    styles.themeToggleButton,
                    pressed && styles.topIconButtonPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel={
                    isDark ? 'Switch to light mode' : 'Switch to dark mode'
                  }
                >
                  <Text style={styles.themeToggleIcon}>
                    {isDark ? '☀' : '☾'}
                  </Text>
                </Pressable>
              )}

              <Pressable
                style={styles.topIconButton}
                accessibilityRole="button"
                accessibilityLabel="Notifications"
              >
                <Text style={styles.topIcon}>♧</Text>
                <View style={styles.notificationDot} />
              </Pressable>

              {!isDesktop && (
                <Pressable
                  onPress={logout}
                  style={({ pressed }) => [
                    styles.topIconButton,
                    pressed && styles.topIconButtonPressed,
                  ]}
                  accessibilityRole="button"
                  accessibilityLabel="Sign out"
                >
                  <Text style={styles.mobileSignOutIcon}>↪</Text>
                </Pressable>
              )}

              <View style={styles.profile}>
                <View style={styles.profileAvatar}>
                  <Text style={styles.profileAvatarText}>
                    {user.full_name.charAt(0).toUpperCase()}
                  </Text>
                </View>

                {isTablet && (
                  <View>
                    <Text style={styles.profileName}>
                      {user.full_name}
                    </Text>
                    <Text style={styles.profileRole}>
                      {user.role}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          </View>

          {!isDesktop && (
            <>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                style={styles.mobileNav}
                contentContainerStyle={styles.mobileNavContent}
              >
                {isManager ? (
                  <>
                    <NavItem label="Dashboard" icon="◫" active />

                    <NavItem
                      label="Projects"
                      icon="▣"
                      onPress={() => router.push('/projects')}
                    />

                    <NavItem label="All Tasks" icon="☷" />
                    <NavItem label="Sprints" icon="◷" />
                    <NavItem label="GitHub" icon="⌘" />
                    <NavItem label="Members" icon="♧" />
                  </>
                ) : (
                  <>
                    <NavItem label="My Tasks" icon="☷" active />
                    <NavItem label="My Sprint" icon="◷" />
                    <NavItem label="Notifications" icon="♧" />
                  </>
                )}
              </ScrollView>

              <View style={styles.mobileWorkspaceContainer}>
                <WorkspacePicker
                  workspaces={workspaces}
                  selectedWorkspace={selectedWorkspace}
                  loading={workspaceLoading}
                  error={workspaceError}
                  isOpen={workspacePickerOpen}
                  onToggle={() =>
                    setWorkspacePickerOpen((current) => !current)
                  }
                  onSelect={selectWorkspace}
                  onRetry={loadWorkspaces}
                />
              </View>
            </>
          )}

          <ScrollView
            style={styles.dashboardScroll}
            contentContainerStyle={styles.dashboardContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.welcomeBanner}>
              <View style={styles.bannerContent}>
                <Text style={styles.bannerEyebrow}>
                  {isManager
                    ? 'YOUR WORKSPACE AT A GLANCE'
                    : 'YOUR PERSONAL WORKSPACE'}
                </Text>

                <Text style={styles.bannerTitle}>
                  Good to see you, {firstName}.
                </Text>

                <Text style={styles.bannerDescription}>
                  {isManager
                    ? "Here's what's happening with your projects today."
                    : "Here's an overview of your tasks and current sprint."}
                </Text>
              </View>

              <View style={styles.bannerDecorationOne} />
              <View style={styles.bannerDecorationTwo} />
            </View>

            {isManager ? (
              <ManagerDashboard />
            ) : (
              <DeveloperDashboard />
            )}

            <View style={styles.backendFooter}>
              <BackendStatus status={healthStatus} />

              <Pressable onPress={checkBackend}>
                <Text style={styles.refreshText}>
                  Refresh status ↻
                </Text>
              </Pressable>
            </View>

            <Text style={styles.footer}>
              Orbit © {new Date().getFullYear()}
            </Text>

            {!isDesktop && (
              <Pressable
                onPress={toggleTheme}
                style={({ pressed }) => [
                  styles.mobileThemeButton,
                  pressed && styles.topIconButtonPressed,
                ]}
                accessibilityRole="button"
                accessibilityLabel={
                  isDark ? 'Switch to light mode' : 'Switch to dark mode'
                }
              >
                <Text style={styles.themeToggleIcon}>
                  {isDark ? '☀' : '☾'}
                </Text>

                <Text style={styles.mobileThemeButtonText}>
                  {isDark ? 'Light mode' : 'Dark mode'}
                </Text>
              </Pressable>
            )}
          </ScrollView>
        </View>
      </View>
    </SafeAreaView>
  );
}

// Workspace selector
function WorkspacePicker({
  workspaces,
  selectedWorkspace,
  loading,
  error,
  isOpen,
  onToggle,
  onSelect,
  onRetry,
}: {
  workspaces: Workspace[];
  selectedWorkspace: Workspace | null;
  loading: boolean;
  error: string | null;
  isOpen: boolean;
  onToggle: () => void;
  onSelect: (workspace: Workspace) => void;
  onRetry: () => void;
}) {
  const { isDark } = useTheme();
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const workspaceInitial =
    selectedWorkspace?.name?.trim().charAt(0).toUpperCase() || 'W';

  return (
    <View style={styles.workspacePickerContainer}>
      <Pressable
        onPress={onToggle}
        disabled={loading}
        style={({ pressed }) => [
          styles.workspaceSelector,
          pressed && styles.workspaceSelectorPressed,
        ]}
        accessibilityRole="button"
        accessibilityLabel="Choose workspace"
        accessibilityState={{ expanded: isOpen }}
      >
        <View style={styles.workspaceAvatar}>
          {loading ? (
            <ActivityIndicator size="small" color={COLORS.blue} />
          ) : (
            <Text style={styles.workspaceAvatarText}>
              {workspaceInitial}
            </Text>
          )}
        </View>

        <View style={styles.workspaceInfo}>
          <Text style={styles.workspaceName} numberOfLines={1}>
            {loading
              ? 'Loading workspaces...'
              : selectedWorkspace?.name ?? 'No workspace'}
          </Text>

          <Text style={styles.workspaceSubtitle} numberOfLines={1}>
            {selectedWorkspace
              ? `${selectedWorkspace.current_user_role} workspace`
              : error
                ? 'Could not load workspaces'
                : 'No workspace membership'}
          </Text>
        </View>

        <Text style={styles.chevron}>
          {isOpen ? '⌃' : '⌄'}
        </Text>
      </Pressable>

      {isOpen && (
        <View style={styles.workspaceDropdown}>
          {loading ? (
            <View style={styles.workspaceMessage}>
              <ActivityIndicator size="small" color={COLORS.blue} />
              <Text style={styles.workspaceMessageText}>
                Loading workspaces...
              </Text>
            </View>
          ) : error ? (
            <View style={styles.workspaceMessage}>
              <Text style={styles.workspaceErrorText}>{error}</Text>

              <Pressable
                onPress={onRetry}
                style={styles.workspaceRetryButton}
              >
                <Text style={styles.workspaceRetryText}>
                  Try again
                </Text>
              </Pressable>
            </View>
          ) : workspaces.length === 0 ? (
            <View style={styles.workspaceMessage}>
              <Text style={styles.workspaceMessageText}>
                You don't belong to any workspaces yet.
              </Text>
            </View>
          ) : (
            <>
              <Text style={styles.workspaceDropdownLabel}>
                YOUR WORKSPACES
              </Text>

              {workspaces.map((workspace) => {
                const isSelected =
                  selectedWorkspace?.id === workspace.id;

                const initial =
                  workspace.name.trim().charAt(0).toUpperCase() || 'W';

                return (
                  <Pressable
                    key={workspace.id}
                    onPress={() => onSelect(workspace)}
                    style={({ pressed }) => [
                      styles.workspaceOption,
                      isSelected && styles.workspaceOptionSelected,
                      pressed && styles.workspaceOptionPressed,
                    ]}
                  >
                    <View
                      style={[
                        styles.workspaceOptionAvatar,
                        isSelected &&
                          styles.workspaceOptionAvatarSelected,
                      ]}
                    >
                      <Text
                        style={[
                          styles.workspaceOptionAvatarText,
                          isSelected &&
                            styles.workspaceOptionAvatarTextSelected,
                        ]}
                      >
                        {initial}
                      </Text>
                    </View>

                    <View style={styles.workspaceOptionInfo}>
                      <Text
                        numberOfLines={1}
                        style={[
                          styles.workspaceOptionName,
                          isSelected &&
                            styles.workspaceOptionNameSelected,
                        ]}
                      >
                        {workspace.name}
                      </Text>

                      <Text style={styles.workspaceOptionRole}>
                        {workspace.current_user_role}
                      </Text>
                    </View>

                    {isSelected && (
                      <Text style={styles.workspaceSelectedCheck}>
                        ✓
                      </Text>
                    )}
                  </Pressable>
                );
              })}
            </>
          )}
        </View>
      )}
    </View>
  );
}

// Manager dashboard
function ManagerDashboard() {
  const { isDark } = useTheme();
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  return (
    <>
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionHeading}>Overview</Text>
          <Text style={styles.sectionSubheading}>
            A snapshot of your team's progress
          </Text>
        </View>

        <Text style={styles.dateText}>
          {new Date().toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </Text>
      </View>

      <View style={styles.metricsGrid}>
        <MetricCard label="Total tasks" value="24" note="Across all projects" icon="☷" accent="blue" trend="+12%" />
        <MetricCard label="In progress" value="07" note="Currently being worked on" icon="◷" accent="teal" trend="Active" />
        <MetricCard label="Completed" value="08" note="Tasks successfully finished" icon="✓" accent="orange" trend="+8%" />
        <MetricCard label="Overdue tasks" value="04" note="Need your attention" icon="!" accent="red" trend="Action needed" />
      </View>

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionHeading}>Project analytics</Text>
          <Text style={styles.sectionSubheading}>
            Track your sprint and task performance
          </Text>
        </View>

        <View style={styles.periodPill}>
          <Text style={styles.periodText}>This sprint ⌄</Text>
        </View>
      </View>

      <View style={styles.chartsGrid}>
        <View style={[styles.panel, styles.burndownPanel]}>
          <View style={styles.panelHeader}>
            <View>
              <Text style={styles.panelTitle}>Sprint progress</Text>
              <Text style={styles.panelSubtitle}>
                Sprint 02 · Dec 14 – Dec 27
              </Text>
            </View>

            <View style={styles.panelIcon}>
              <Text style={styles.panelIconText}>↗</Text>
            </View>
          </View>

          <View style={styles.sprintSummary}>
            <Text style={styles.sprintPercentage}>67%</Text>

            <View style={styles.sprintSummaryText}>
              <Text style={styles.sprintSummaryTitle}>Sprint completed</Text>
              <Text style={styles.sprintSummaryCaption}>
                8 of 12 tasks finished
              </Text>
            </View>
          </View>

          <View style={styles.progressTrack}>
            <View style={styles.progressFill} />
          </View>

          <View style={styles.chart}>
            <View style={styles.chartYAxis}>
              {['12', '9', '6', '3', '0'].map((value) => (
                <Text key={value} style={styles.axisLabel}>
                  {value}
                </Text>
              ))}
            </View>

            <View style={styles.chartArea}>
              {[0, 25, 50, 75, 100].map((position) => (
                <View
                  key={position}
                  style={[styles.gridLine, { top: `${position}%` }]}
                />
              ))}

              <View style={styles.chartBars}>
                {[100, 82, 68, 55, 42, 28, 18].map((height, index) => (
                  <View key={index} style={styles.chartBarColumn}>
                    <View
                      style={[
                        styles.chartBar,
                        { height: `${height}%` },
                        index === 6 && styles.chartBarLast,
                      ]}
                    />
                  </View>
                ))}
              </View>
            </View>
          </View>

          <View style={styles.chartDates}>
            <Text style={styles.axisLabel}>Dec 14</Text>
            <Text style={styles.axisLabel}>Dec 16</Text>
            <Text style={styles.axisLabel}>Dec 18</Text>
            <Text style={styles.axisLabel}>Dec 21</Text>
            <Text style={styles.axisLabel}>Dec 27</Text>
          </View>
        </View>

        <View style={[styles.panel, styles.statusPanel]}>
          <View style={styles.panelHeader}>
            <View>
              <Text style={styles.panelTitle}>Task distribution</Text>
              <Text style={styles.panelSubtitle}>All workspace tasks</Text>
            </View>

            <View style={styles.panelIcon}>
              <Text style={styles.panelIconText}>⌁</Text>
            </View>
          </View>

          <View style={styles.donutArea}>
            <View style={styles.donut}>
              <View style={styles.donutInner}>
                <Text style={styles.donutValue}>24</Text>
                <Text style={styles.donutLabel}>Total tasks</Text>
              </View>
            </View>
          </View>

          <View style={styles.statusLegend}>
            <StatusLegend color={COLORS.teal} label="Completed" value="8" />
            <StatusLegend color={COLORS.blue} label="In progress" value="7" />
            <StatusLegend color="#C9CBD7" label="To do" value="9" />
          </View>
        </View>
      </View>

      <View style={styles.bottomGrid}>
        <View style={[styles.panel, styles.bottomPanel]}>
          <View style={styles.panelHeader}>
            <View>
              <Text style={styles.panelTitle}>Overdue tasks</Text>
              <Text style={styles.panelSubtitle}>
                Tasks that need your attention
              </Text>
            </View>

            <View style={styles.overdueBadge}>
              <Text style={styles.overdueBadgeText}>4 overdue</Text>
            </View>
          </View>

          <TaskRow title="Update notification preferences" project="Mobile App Redesign" initials="MP" date="Dec 16" color="#E9E8FF" />
          <TaskRow title="Fix onboarding layout on iOS" project="Mobile App Redesign" initials="JW" date="Dec 17" color="#E4F5F1" />
          <TaskRow title="Create Kanban API endpoint" project="Mobile App Redesign" initials="SB" date="Dec 18" color="#FFF0E1" />
        </View>

        <View style={[styles.panel, styles.bottomPanel]}>
          <View style={styles.panelHeader}>
            <View>
              <Text style={styles.panelTitle}>GitHub activity</Text>
              <Text style={styles.panelSubtitle}>
                Latest updates from your team
              </Text>
            </View>

            <View style={styles.githubMark}>
              <Text style={styles.githubMarkText}>⌘</Text>
            </View>
          </View>

          <ActivityRow title="Add authentication middleware" subtitle="Sara Benali · 2 hours ago" status="Merged" />
          <ActivityRow title="Update Kanban board styles" subtitle="James Wilson · 4 hours ago" status="Commit" />
          <ActivityRow title="Fix mobile navigation overflow" subtitle="Maya Patel · Yesterday" status="Open" />
        </View>
      </View>
    </>
  );
}

// Developer dashboard
function DeveloperDashboard() {
  const { isDark } = useTheme();
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const columns: TaskStatus[] = ['To do', 'In progress', 'Done'];
  const [selectedFilter, setSelectedFilter] = useState('All');

  const tasks = DEVELOPER_TASKS.filter((task) => {
    if (selectedFilter === 'All') return true;
    return task.priority === selectedFilter;
  });

  const todoCount = DEVELOPER_TASKS.filter((task) => task.status === 'To do').length;
  const progressCount = DEVELOPER_TASKS.filter((task) => task.status === 'In progress').length;
  const doneCount = DEVELOPER_TASKS.filter((task) => task.status === 'Done').length;

  return (
    <>
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionHeading}>My overview</Text>
          <Text style={styles.sectionSubheading}>
            Your personal development progress
          </Text>
        </View>

        <Text style={styles.dateText}>
          {new Date().toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </Text>
      </View>

      <View style={styles.metricsGrid}>
        <MetricCard label="My tasks" value={String(DEVELOPER_TASKS.length).padStart(2, '0')} note="Assigned to you" icon="☷" accent="blue" trend="Assigned" />
        <MetricCard label="In progress" value={String(progressCount).padStart(2, '0')} note="Currently working on" icon="◷" accent="teal" trend="Active" />
        <MetricCard label="Completed" value={String(doneCount).padStart(2, '0')} note="Successfully finished" icon="✓" accent="orange" trend="Done" />
      </View>

      <View style={[styles.panel, styles.developerSprintPanel]}>
        <View style={styles.panelHeader}>
          <View>
            <Text style={styles.panelTitle}>My current sprint</Text>
            <Text style={styles.panelSubtitle}>Sprint 02 · Dec 14 – Dec 27</Text>
          </View>

          <View style={styles.sprintTag}>
            <Text style={styles.sprintTagText}>Active</Text>
          </View>
        </View>

        <View style={styles.sprintSummary}>
          <Text style={styles.sprintPercentage}>
            {Math.round((doneCount / DEVELOPER_TASKS.length) * 100)}%
          </Text>

          <View style={styles.sprintSummaryText}>
            <Text style={styles.sprintSummaryTitle}>Personal sprint progress</Text>
            <Text style={styles.sprintSummaryCaption}>
              {doneCount} of {DEVELOPER_TASKS.length} tasks completed
            </Text>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              { width: `${(doneCount / DEVELOPER_TASKS.length) * 100}%` },
            ]}
          />
        </View>

        <View style={styles.sprintStats}>
          <View style={styles.sprintStat}>
            <View style={[styles.legendDot, { backgroundColor: '#C9CBD7' }]} />
            <Text style={styles.sprintStatText}>To do: {todoCount}</Text>
          </View>

          <View style={styles.sprintStat}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.blue }]} />
            <Text style={styles.sprintStatText}>In progress: {progressCount}</Text>
          </View>

          <View style={styles.sprintStat}>
            <View style={[styles.legendDot, { backgroundColor: COLORS.teal }]} />
            <Text style={styles.sprintStatText}>Done: {doneCount}</Text>
          </View>
        </View>
      </View>

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionHeading}>My tasks</Text>
          <Text style={styles.sectionSubheading}>
            Keep track of your assigned work
          </Text>
        </View>
      </View>

      <View style={styles.filterRow}>
        {['All', 'High', 'Medium', 'Low'].map((filter) => (
          <Pressable
            key={filter}
            onPress={() => setSelectedFilter(filter)}
            style={[
              styles.filterButton,
              selectedFilter === filter && styles.filterButtonActive,
            ]}
          >
            <Text
              style={[
                styles.filterButtonText,
                selectedFilter === filter && styles.filterButtonTextActive,
              ]}
            >
              {filter}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.kanbanGrid}>
        {columns.map((column) => {
          const columnTasks = tasks.filter((task) => task.status === column);

          return (
            <View key={column} style={styles.kanbanColumn}>
              <View style={styles.kanbanColumnHeader}>
                <View
                  style={[
                    styles.kanbanColumnDot,
                    column === 'To do' && styles.todoDot,
                    column === 'In progress' && styles.progressDot,
                    column === 'Done' && styles.doneDot,
                  ]}
                />

                <Text style={styles.kanbanColumnTitle}>{column}</Text>
                <Text style={styles.kanbanCount}>{columnTasks.length}</Text>
              </View>

              {columnTasks.length === 0 ? (
                <View style={styles.emptyColumn}>
                  <Text style={styles.emptyColumnText}>No tasks here</Text>
                </View>
              ) : (
                columnTasks.map((task) => (
                  <View key={task.id} style={styles.developerTaskCard}>
                    <View style={styles.developerTaskTop}>
                      <Text
                        style={[
                          styles.priorityBadge,
                          task.priority === 'High' && styles.priorityHigh,
                          task.priority === 'Medium' && styles.priorityMedium,
                          task.priority === 'Low' && styles.priorityLow,
                        ]}
                      >
                        {task.priority}
                      </Text>
                    </View>

                    <Text style={styles.developerTaskTitle}>{task.title}</Text>
                    <Text style={styles.developerTaskProject}>{task.project}</Text>

                    <View style={styles.developerTaskFooter}>
                      <Text style={styles.taskCardId}>TASK-{task.id}</Text>
                      <Text style={styles.taskCardStatus}>{task.status}</Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          );
        })}
      </View>

      <View style={styles.notificationPanel}>
        <View style={styles.notificationIcon}>
          <Text style={styles.notificationIconText}>♧</Text>
        </View>

        <View style={styles.notificationInfo}>
          <Text style={styles.panelTitle}>Stay up to date</Text>
          <Text style={styles.panelSubtitle}>
            Check your notifications for new assignments and team updates.
          </Text>
        </View>
      </View>
    </>
  );
}

// Navigation item
function NavItem({
  label,
  icon,
  active = false,
  onPress,
}: {
  label: string;
  icon: string;
  active?: boolean;
  onPress?: () => void;
}) {
  const { isDark } = useTheme();
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  return (
    <Pressable
      onPress={onPress}
      disabled={!onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [
        styles.navItem,
        active && styles.navItemActive,
        pressed && { opacity: 0.65 },
      ]}
    >
      <Text style={[styles.navIcon, active && styles.navIconActive]}>
        {icon}
      </Text>

      <Text style={[styles.navText, active && styles.navTextActive]}>
        {label}
      </Text>

      {active && <View style={styles.navIndicator} />}
    </Pressable>
  );
}

function MetricCard({
  label,
  value,
  note,
  icon,
  accent,
  trend,
}: {
  label: string;
  value: string;
  note: string;
  icon: string;
  accent: 'blue' | 'teal' | 'orange' | 'red';
  trend: string;
}) {
  const { isDark } = useTheme();
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const accentStyle = {
    blue: styles.metricIconBlue,
    teal: styles.metricIconTeal,
    orange: styles.metricIconOrange,
    red: styles.metricIconRed,
  }[accent];

  const trendColor = {
    blue: COLORS.blue,
    teal: COLORS.teal,
    orange: COLORS.orange,
    red: COLORS.red,
  }[accent];

  return (
    <View style={styles.metricCard}>
      <View style={styles.metricTop}>
        <Text style={styles.metricLabel}>{label}</Text>
        <View style={[styles.metricIcon, accentStyle]}>
          <Text style={[styles.metricIconText, { color: trendColor }]}>{icon}</Text>
        </View>
      </View>

      <Text style={styles.metricValue}>{value}</Text>

      <View style={styles.metricBottom}>
        <Text style={styles.metricNote}>{note}</Text>
        <Text style={[styles.metricTrend, { color: trendColor }]}>{trend}</Text>
      </View>
    </View>
  );
}

function StatusLegend({
  color,
  label,
  value,
}: {
  color: string;
  label: string;
  value: string;
}) {
  const { isDark } = useTheme();
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  return (
    <View style={styles.statusLegendRow}>
      <View style={[styles.legendDot, { backgroundColor: color }]} />
      <Text style={styles.statusLegendText}>{label}</Text>
      <Text style={styles.statusLegendValue}>{value}</Text>
    </View>
  );
}

function TaskRow({
  title,
  project,
  initials,
  date,
  color,
}: {
  title: string;
  project: string;
  initials: string;
  date: string;
  color: string;
}) {
  const { isDark } = useTheme();
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  return (
    <View style={styles.taskRow}>
      <View style={styles.taskInfo}>
        <Text style={styles.taskTitle} numberOfLines={1}>{title}</Text>
        <Text style={styles.taskProject}>{project}</Text>
      </View>

      <View style={[styles.taskAvatar, { backgroundColor: color }]}>
        <Text style={styles.taskInitials}>{initials}</Text>
      </View>

      <Text style={styles.taskDate}>{date}</Text>
    </View>
  );
}

function ActivityRow({
  title,
  subtitle,
  status,
}: {
  title: string;
  subtitle: string;
  status: string;
}) {
  const { isDark } = useTheme();
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  return (
    <View style={styles.activityRow}>
      <View style={styles.activityIcon}>
        <Text style={styles.activityIconText}>⌘</Text>
      </View>

      <View style={styles.activityInfo}>
        <Text style={styles.activityTitle} numberOfLines={1}>{title}</Text>
        <Text style={styles.activitySubtitle}>{subtitle}</Text>
      </View>

      <View style={styles.activityStatusPill}>
        <Text style={styles.activityStatus}>{status}</Text>
      </View>
    </View>
  );
}

function BackendStatus({ status }: { status: HealthStatus }) {
  const { isDark } = useTheme();
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  return (
    <View style={styles.backendStatus}>
      <View
        style={[
          styles.backendDot,
          status === 'offline' && styles.backendDotOffline,
          status === 'loading' && styles.backendDotLoading,
        ]}
      />

      <Text style={styles.backendStatusText}>API {status}</Text>
    </View>
  );
}

function createStyles(isDark: boolean) {
  const c = {
    background: isDark ? '#141523' : '#F8F9FC',
    surface: isDark ? '#1D1F33' : '#FFFFFF',
    surfaceAlt: isDark ? '#272940' : '#F3F4F8',
    text: isDark ? '#F5F5FF' : '#15182B',
    secondary: isDark ? '#B5BBD1' : '#525A70',
    muted: isDark ? '#9299B2' : '#858DA2',
    border: isDark ? '#32364D' : '#E6E8F0',
  };

  return StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: c.background },
    app: { flex: 1, flexDirection: 'row', backgroundColor: c.background },

    loadingScreen: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: c.background,
    },

    authScreen: {
      flex: 1,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: c.background,
      padding: 24,
    },

    authCard: {
      width: '100%',
      maxWidth: 430,
      backgroundColor: c.surface,
      padding: 36,
      borderRadius: 22,
      borderWidth: 1,
      borderColor: c.border,
    },

    brandName: {
      fontFamily: FONT.bold,
      fontSize: 25,
      color: COLORS.blue,
      letterSpacing: -1,
    },

    authTitle: {
      fontFamily: FONT.bold,
      fontSize: 29,
      color: c.text,
      lineHeight: 38,
      marginTop: 32,
    },

    authDescription: {
      fontFamily: FONT.regular,
      fontSize: 14,
      color: c.secondary,
      lineHeight: 23,
      marginTop: 12,
      marginBottom: 30,
    },

    primaryButton: {
      backgroundColor: COLORS.blue,
      borderRadius: 10,
      padding: 16,
      alignItems: 'center',
      marginBottom: 12,
    },

    primaryButtonText: {
      fontFamily: FONT.medium,
      color: '#FFFFFF',
      fontSize: 14,
    },

    secondaryButton: {
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 10,
      padding: 16,
      alignItems: 'center',
      backgroundColor: c.surfaceAlt,
    },

    secondaryButtonText: {
      fontFamily: FONT.medium,
      color: c.text,
      fontSize: 14,
    },

    sidebar: {
      width: 248,
      backgroundColor: c.surface,
      borderRightWidth: 1,
      borderRightColor: c.border,
      paddingHorizontal: 19,
      paddingTop: 24,
      paddingBottom: 18,
    },

    brand: {
      height: 48,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      marginBottom: 28,
      paddingHorizontal: 7,
    },

    workspacePickerContainer: {
      position: 'relative',
      zIndex: 20,
      marginBottom: 30,
    },

    workspaceSelector: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 11,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      marginBottom: 0,
      backgroundColor: c.surfaceAlt,
    },

    workspaceSelectorPressed: {
      opacity: 0.75,
    },

    workspaceAvatar: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: isDark ? '#332D63' : COLORS.blueSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },

    workspaceAvatarText: {
      fontFamily: FONT.bold,
      color: isDark ? '#AAA5FF' : COLORS.blue,
      fontSize: 15,
    },

    workspaceInfo: {
      flex: 1,
      marginLeft: 10,
      minWidth: 0,
    },

    workspaceName: {
      fontFamily: FONT.medium,
      fontSize: 12,
      color: c.text,
    },

    workspaceSubtitle: {
      fontFamily: FONT.regular,
      fontSize: 11,
      color: c.muted,
      marginTop: 4,
      textTransform: 'capitalize',
    },

    chevron: {
      color: c.secondary,
      fontSize: 17,
      marginLeft: 5,
    },

    workspaceDropdown: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 11,
      marginTop: 7,
      padding: 7,
      elevation: 5,
      shadowColor: '#000000',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: isDark ? 0.25 : 0.08,
      shadowRadius: 8,
    },

    workspaceDropdownLabel: {
      fontFamily: FONT.bold,
      fontSize: 9,
      letterSpacing: 1,
      color: c.muted,
      paddingHorizontal: 9,
      paddingVertical: 9,
    },

    workspaceOption: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 9,
      borderRadius: 8,
      gap: 9,
    },

    workspaceOptionSelected: {
      backgroundColor: isDark ? '#332D63' : COLORS.blueSoft,
    },

    workspaceOptionPressed: {
      opacity: 0.7,
    },

    workspaceOptionAvatar: {
      width: 30,
      height: 30,
      borderRadius: 8,
      backgroundColor: c.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },

    workspaceOptionAvatarSelected: {
      backgroundColor: isDark ? '#514A91' : '#DCD9FF',
    },

    workspaceOptionAvatarText: {
      fontFamily: FONT.bold,
      fontSize: 12,
      color: c.secondary,
    },

    workspaceOptionAvatarTextSelected: {
      color: isDark ? '#FFFFFF' : COLORS.blue,
    },

    workspaceOptionInfo: {
      flex: 1,
      minWidth: 0,
    },

    workspaceOptionName: {
      fontFamily: FONT.medium,
      fontSize: 11,
      color: c.text,
    },

    workspaceOptionNameSelected: {
      color: isDark ? '#AAA5FF' : COLORS.blue,
    },

    workspaceOptionRole: {
      fontFamily: FONT.regular,
      fontSize: 9,
      color: c.muted,
      marginTop: 3,
      textTransform: 'capitalize',
    },

    workspaceSelectedCheck: {
      fontFamily: FONT.bold,
      color: COLORS.teal,
      fontSize: 14,
    },

    workspaceMessage: {
      padding: 12,
      gap: 9,
    },

    workspaceMessageText: {
      fontFamily: FONT.regular,
      color: c.secondary,
      fontSize: 10,
      lineHeight: 16,
    },

    workspaceErrorText: {
      fontFamily: FONT.regular,
      color: COLORS.red,
      fontSize: 10,
      lineHeight: 16,
    },

    workspaceRetryButton: {
      alignSelf: 'flex-start',
      paddingVertical: 5,
      paddingHorizontal: 9,
      borderRadius: 6,
      backgroundColor: isDark ? '#332D63' : COLORS.blueSoft,
    },

    workspaceRetryText: {
      fontFamily: FONT.medium,
      color: COLORS.blue,
      fontSize: 10,
    },

    mobileWorkspaceContainer: {
      paddingHorizontal: 14,
      paddingTop: 10,
      paddingBottom: 4,
      backgroundColor: c.background,
      zIndex: 20,
    },

    navLabel: {
      fontFamily: FONT.bold,
      color: c.muted,
      fontSize: 9,
      letterSpacing: 1.3,
      marginBottom: 12,
      marginLeft: 10,
    },

    navLabelSecond: { marginTop: 27 },

    navItem: {
      minHeight: 43,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 11,
      borderRadius: 9,
      marginBottom: 5,
      position: 'relative',
    },

    navItemActive: {
      backgroundColor: isDark ? '#332D63' : COLORS.blueSoft,
    },

    navIcon: { width: 25, fontSize: 17, color: c.muted },

    navIconActive: { color: isDark ? '#AAA5FF' : COLORS.blue },

    navText: {
      fontFamily: FONT.medium,
      fontSize: 12,
      color: c.secondary,
    },

    navTextActive: { color: isDark ? '#AAA5FF' : COLORS.blue },

    navIndicator: {
      position: 'absolute',
      left: -19,
      top: 8,
      bottom: 8,
      width: 3,
      borderTopRightRadius: 4,
      borderBottomRightRadius: 4,
      backgroundColor: COLORS.blue,
    },

    sidebarBottom: { marginTop: 'auto' },

    sidebarHelp: {
      backgroundColor: c.surfaceAlt,
      borderRadius: 12,
      padding: 14,
      marginBottom: 18,
    },

    helpTitle: {
      fontFamily: FONT.medium,
      color: c.text,
      fontSize: 12,
    },

    helpDescription: {
      fontFamily: FONT.regular,
      color: c.secondary,
      fontSize: 10,
      marginTop: 5,
    },

    signOutButton: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
      paddingHorizontal: 10,
      paddingVertical: 10,
    },

    signOutIcon: { fontSize: 17, color: COLORS.red },

    logoutText: {
      fontFamily: FONT.medium,
      color: COLORS.red,
      fontSize: 12,
    },

    main: { flex: 1, minWidth: 0, backgroundColor: c.background },

    topBar: {
      minHeight: 70,
      backgroundColor: c.surface,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 28,
    },

    breadcrumbs: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 11,
    },

    breadcrumbMuted: {
      fontFamily: FONT.regular,
      fontSize: 12,
      color: c.muted,
    },

    breadcrumbSeparator: { color: c.muted, fontSize: 12 },

    breadcrumbCurrent: {
      fontFamily: FONT.medium,
      fontSize: 12,
      color: c.text,
    },

    topActions: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 15,
    },

    searchBox: {
      height: 38,
      width: 235,
      borderRadius: 9,
      backgroundColor: c.surfaceAlt,
      borderWidth: 1,
      borderColor: c.border,
      flexDirection: 'row',
      alignItems: 'center',
      paddingHorizontal: 11,
      gap: 8,
      marginRight: 5,
    },

    searchIcon: { fontSize: 19, color: c.muted },

    searchText: {
      flex: 1,
      fontFamily: FONT.regular,
      fontSize: 11,
      color: c.muted,
    },

    searchShortcut: {
      fontFamily: FONT.regular,
      fontSize: 9,
      color: c.muted,
      backgroundColor: c.surface,
      paddingHorizontal: 5,
      paddingVertical: 3,
      borderRadius: 4,
    },

    topIconButton: {
      width: 35,
      height: 35,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: c.surfaceAlt,
      position: 'relative',
    },

    topIconButtonPressed: {
      opacity: 0.65,
      transform: [{ scale: 0.95 }],
    },

    themeToggleButton: { borderWidth: 1, borderColor: c.border },

    themeToggleIcon: {
      fontSize: 20,
      color: isDark ? '#F4B45F' : COLORS.blue,
    },

    mobileThemeButton: {
      alignSelf: 'flex-start',
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      marginTop: 18,
      paddingHorizontal: 13,
      paddingVertical: 10,
      borderRadius: 9,
      borderWidth: 1,
      borderColor: c.border,
      backgroundColor: c.surface,
    },

    mobileThemeButtonText: {
      fontFamily: FONT.medium,
      fontSize: 11,
      color: c.secondary,
    },

    topIcon: { color: c.secondary, fontSize: 17 },

    mobileSignOutIcon: {
      color: COLORS.red,
      fontSize: 19,
      fontFamily: FONT.bold,
    },

    notificationDot: {
      position: 'absolute',
      top: 7,
      right: 7,
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: COLORS.red,
    },

    profile: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
      marginLeft: 4,
    },

    profileAvatar: {
      width: 35,
      height: 35,
      borderRadius: 18,
      backgroundColor: isDark ? '#332D63' : COLORS.blueSoft,
      justifyContent: 'center',
      alignItems: 'center',
    },

    profileAvatarText: {
      fontFamily: FONT.bold,
      color: isDark ? '#AAA5FF' : COLORS.blue,
      fontSize: 13,
    },

    profileName: {
      fontFamily: FONT.medium,
      color: c.text,
      fontSize: 11,
    },

    profileRole: {
      fontFamily: FONT.regular,
      color: c.muted,
      fontSize: 10,
      marginTop: 3,
      textTransform: 'capitalize',
    },

    mobileNav: {
      backgroundColor: c.surface,
      maxHeight: 54,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },

    mobileNavContent: {
      alignItems: 'center',
      paddingHorizontal: 13,
      paddingVertical: 5,
      gap: 5,
    },

    dashboardScroll: { flex: 1 },

    dashboardContent: {
      paddingHorizontal: 28,
      paddingTop: 25,
      paddingBottom: 30,
      maxWidth: 1500,
      width: '100%',
      alignSelf: 'center',
    },

    welcomeBanner: {
      minHeight: 190,
      borderRadius: 17,
      backgroundColor: COLORS.blue,
      padding: 27,
      marginBottom: 29,
      overflow: 'hidden',
      position: 'relative',
      justifyContent: 'center',
    },

    bannerContent: { zIndex: 2, maxWidth: 540 },

    bannerEyebrow: {
      fontFamily: FONT.bold,
      color: '#DAD9FF',
      fontSize: 9,
      letterSpacing: 1.7,
      marginBottom: 12,
    },

    bannerTitle: {
      fontFamily: FONT.bold,
      color: '#FFFFFF',
      fontSize: 27,
      letterSpacing: -0.6,
    },

    bannerDescription: {
      fontFamily: FONT.regular,
      color: '#E1E0FF',
      fontSize: 12,
      marginTop: 9,
    },

    bannerDecorationOne: {
      position: 'absolute',
      width: 260,
      height: 260,
      borderRadius: 130,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.13)',
      right: 80,
      top: -110,
    },

    bannerDecorationTwo: {
      position: 'absolute',
      width: 210,
      height: 210,
      borderRadius: 105,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.13)',
      right: -25,
      bottom: -130,
    },

    sectionHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 15,
      marginTop: 4,
    },

    sectionHeading: {
      fontFamily: FONT.bold,
      fontSize: 17,
      color: c.text,
      letterSpacing: -0.3,
    },

    sectionSubheading: {
      fontFamily: FONT.regular,
      fontSize: 11,
      color: c.muted,
      marginTop: 5,
    },

    dateText: {
      fontFamily: FONT.medium,
      color: c.secondary,
      fontSize: 10,
    },

    metricsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 13,
      marginBottom: 29,
    },

    metricCard: {
      flexGrow: 1,
      flexBasis: '21%',
      minWidth: 145,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 13,
      padding: 16,
      minHeight: 140,
    },

    metricTop: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
    },

    metricLabel: {
      fontFamily: FONT.medium,
      fontSize: 11,
      color: c.secondary,
    },

    metricIcon: {
      width: 31,
      height: 31,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },

    metricIconBlue: { backgroundColor: isDark ? '#332D63' : COLORS.blueSoft },
    metricIconTeal: { backgroundColor: isDark ? '#203D3C' : COLORS.tealSoft },
    metricIconOrange: { backgroundColor: isDark ? '#42352B' : '#FFF3E5' },
    metricIconRed: { backgroundColor: isDark ? '#432B38' : '#FFF0F1' },

    metricIconText: { fontFamily: FONT.bold, fontSize: 16 },

    metricValue: {
      fontFamily: FONT.bold,
      fontSize: 29,
      letterSpacing: -0.8,
      color: c.text,
      marginTop: 15,
    },

    metricBottom: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      gap: 5,
      marginTop: 8,
    },

    metricNote: {
      fontFamily: FONT.regular,
      fontSize: 9,
      color: c.muted,
      flexShrink: 1,
    },

    metricTrend: {
      fontFamily: FONT.medium,
      fontSize: 8,
      overflow: 'hidden',
    },

    periodPill: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 8,
      paddingHorizontal: 11,
      paddingVertical: 8,
    },

    periodText: {
      fontFamily: FONT.medium,
      fontSize: 10,
      color: c.secondary,
    },

    chartsGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 15,
      marginBottom: 17,
    },

    panel: {
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 14,
      padding: 19,
    },

    burndownPanel: { flex: 1.55, minWidth: 280, minHeight: 340 },
    statusPanel: { flex: 1, minWidth: 240, minHeight: 340 },

    panelHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 17,
    },

    panelTitle: { fontFamily: FONT.bold, color: c.text, fontSize: 13 },

    panelSubtitle: {
      fontFamily: FONT.regular,
      color: c.muted,
      fontSize: 10,
      marginTop: 5,
    },

    panelIcon: {
      width: 29,
      height: 29,
      borderRadius: 8,
      backgroundColor: c.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },

    panelIconText: { color: c.secondary, fontSize: 15 },

    sprintSummary: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginBottom: 12,
    },

    sprintPercentage: {
      fontFamily: FONT.bold,
      fontSize: 28,
      color: COLORS.blue,
    },

    sprintSummaryText: { gap: 4 },

    sprintSummaryTitle: {
      fontFamily: FONT.medium,
      color: c.text,
      fontSize: 11,
    },

    sprintSummaryCaption: {
      fontFamily: FONT.regular,
      color: c.muted,
      fontSize: 9,
    },

    progressTrack: {
      height: 6,
      backgroundColor: c.surfaceAlt,
      borderRadius: 4,
      overflow: 'hidden',
      marginBottom: 12,
    },

    progressFill: {
      width: '67%',
      height: '100%',
      backgroundColor: COLORS.blue,
      borderRadius: 4,
    },

    chart: { height: 126, flexDirection: 'row', marginTop: 9 },

    chartYAxis: {
      width: 24,
      justifyContent: 'space-between',
      paddingBottom: 1,
    },

    axisLabel: { fontFamily: FONT.regular, fontSize: 9, color: c.muted },

    chartArea: {
      flex: 1,
      position: 'relative',
      justifyContent: 'flex-end',
      borderBottomWidth: 1,
      borderBottomColor: c.border,
    },

    gridLine: {
      position: 'absolute',
      left: 0,
      right: 0,
      borderTopWidth: 1,
      borderColor: c.border,
      borderStyle: 'dashed',
    },

    chartBars: {
      height: '100%',
      flexDirection: 'row',
      alignItems: 'flex-end',
      justifyContent: 'space-around',
      zIndex: 1,
    },

    chartBarColumn: { width: '8%', height: '100%', justifyContent: 'flex-end' },

    chartBar: {
      width: '100%',
      backgroundColor: COLORS.blue,
      borderTopLeftRadius: 5,
      borderTopRightRadius: 5,
      opacity: 0.78,
    },

    chartBarLast: { backgroundColor: COLORS.teal, opacity: 1 },

    chartDates: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginLeft: 24,
      marginTop: 8,
    },

    donutArea: { alignItems: 'center', justifyContent: 'center', paddingVertical: 5 },

    donut: {
      width: 139,
      height: 139,
      borderRadius: 70,
      borderWidth: 16,
      borderColor: COLORS.blue,
      borderTopColor: COLORS.teal,
      borderLeftColor: COLORS.teal,
      borderRightColor: '#C9CBD7',
      alignItems: 'center',
      justifyContent: 'center',
      transform: [{ rotate: '-35deg' }],
    },

    donutInner: { alignItems: 'center', transform: [{ rotate: '35deg' }] },

    donutValue: { fontFamily: FONT.bold, fontSize: 25, color: c.text },

    donutLabel: {
      fontFamily: FONT.regular,
      fontSize: 9,
      color: c.muted,
      marginTop: 3,
    },

    statusLegend: { gap: 10, marginTop: 12 },

    statusLegendRow: { flexDirection: 'row', alignItems: 'center', gap: 9 },

    legendDot: { width: 8, height: 8, borderRadius: 4 },

    statusLegendText: {
      fontFamily: FONT.regular,
      color: c.secondary,
      fontSize: 10,
      flex: 1,
    },

    statusLegendValue: { fontFamily: FONT.bold, color: c.text, fontSize: 10 },

    bottomGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 15 },

    bottomPanel: { flex: 1, minWidth: 280, padding: 19 },

    overdueBadge: {
      backgroundColor: isDark ? '#432B38' : '#FFF0F1',
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 5,
    },

    overdueBadgeText: {
      fontFamily: FONT.medium,
      fontSize: 9,
      color: COLORS.red,
    },

    taskRow: {
      minHeight: 62,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },

    taskInfo: { flex: 1, minWidth: 0 },

    taskTitle: { fontFamily: FONT.medium, fontSize: 10, color: c.text },

    taskProject: {
      fontFamily: FONT.regular,
      fontSize: 9,
      color: c.muted,
      marginTop: 5,
    },

    taskAvatar: {
      width: 27,
      height: 27,
      borderRadius: 9,
      alignItems: 'center',
      justifyContent: 'center',
    },

    taskInitials: { fontFamily: FONT.bold, fontSize: 9, color: '#55516F' },

    taskDate: { fontFamily: FONT.medium, color: COLORS.red, fontSize: 9 },

    githubMark: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: c.surfaceAlt,
      alignItems: 'center',
      justifyContent: 'center',
    },

    githubMarkText: { color: c.text, fontSize: 16 },

    activityRow: {
      minHeight: 62,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },

    activityIcon: {
      width: 30,
      height: 30,
      borderRadius: 9,
      backgroundColor: isDark ? '#332D63' : COLORS.blueSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },

    activityIconText: {
      color: isDark ? '#AAA5FF' : COLORS.blue,
      fontSize: 15,
    },

    activityInfo: { flex: 1, minWidth: 0 },

    activityTitle: { fontFamily: FONT.medium, fontSize: 10, color: c.text },

    activitySubtitle: {
      fontFamily: FONT.regular,
      fontSize: 9,
      color: c.muted,
      marginTop: 5,
    },

    activityStatusPill: {
      backgroundColor: c.surfaceAlt,
      borderRadius: 6,
      paddingHorizontal: 8,
      paddingVertical: 5,
    },

    activityStatus: {
      fontFamily: FONT.medium,
      fontSize: 8,
      color: isDark ? '#AAA5FF' : COLORS.blue,
    },

    developerSprintPanel: { marginBottom: 29 },

    sprintTag: {
      backgroundColor: isDark ? '#203D3C' : COLORS.tealSoft,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 7,
    },

    sprintTagText: {
      fontFamily: FONT.medium,
      color: COLORS.teal,
      fontSize: 10,
    },

    sprintStats: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 18,
      marginTop: 12,
    },

    sprintStat: { flexDirection: 'row', alignItems: 'center', gap: 7 },

    sprintStatText: {
      fontFamily: FONT.medium,
      fontSize: 10,
      color: c.secondary,
    },

    filterRow: { flexDirection: 'row', gap: 8, marginBottom: 15 },

    filterButton: {
      paddingHorizontal: 15,
      paddingVertical: 8,
      borderRadius: 8,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },

    filterButtonActive: {
      backgroundColor: isDark ? '#332D63' : COLORS.blueSoft,
      borderColor: isDark ? '#514A91' : '#D8D5FF',
    },

    filterButtonText: {
      fontFamily: FONT.medium,
      fontSize: 10,
      color: c.secondary,
    },

    filterButtonTextActive: { color: isDark ? '#AAA5FF' : COLORS.blue },

    kanbanGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      alignItems: 'flex-start',
      gap: 13,
      marginBottom: 25,
    },

    kanbanColumn: {
      flexGrow: 1,
      flexBasis: 210,
      minWidth: 0,
      padding: 12,
      borderRadius: 12,
      backgroundColor: c.surfaceAlt,
    },

    kanbanColumnHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 12,
      paddingHorizontal: 3,
    },

    kanbanColumnDot: { width: 8, height: 8, borderRadius: 4 },

    todoDot: { backgroundColor: '#A0A4B5' },
    progressDot: { backgroundColor: COLORS.blue },
    doneDot: { backgroundColor: COLORS.teal },

    kanbanColumnTitle: {
      fontFamily: FONT.bold,
      fontSize: 11,
      color: c.text,
      flex: 1,
    },

    kanbanCount: { fontFamily: FONT.medium, fontSize: 10, color: c.muted },

    developerTaskCard: {
      backgroundColor: c.surface,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: c.border,
      padding: 13,
      marginBottom: 10,
    },

    developerTaskTop: {
      flexDirection: 'row',
      alignItems: 'center',
      marginBottom: 11,
    },

    priorityBadge: {
      fontFamily: FONT.medium,
      fontSize: 9,
      paddingHorizontal: 8,
      paddingVertical: 5,
      borderRadius: 5,
      overflow: 'hidden',
    },

    priorityHigh: {
      color: COLORS.red,
      backgroundColor: isDark ? '#432B38' : '#FFF0F1',
    },

    priorityMedium: {
      color: COLORS.orange,
      backgroundColor: isDark ? '#42352B' : '#FFF3E5',
    },

    priorityLow: {
      color: COLORS.teal,
      backgroundColor: isDark ? '#203D3C' : COLORS.tealSoft,
    },

    developerTaskTitle: {
      fontFamily: FONT.medium,
      fontSize: 11,
      lineHeight: 17,
      color: c.text,
    },

    developerTaskProject: {
      fontFamily: FONT.regular,
      fontSize: 9,
      color: c.muted,
      marginTop: 7,
    },

    developerTaskFooter: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      borderTopWidth: 1,
      borderTopColor: c.border,
      marginTop: 12,
      paddingTop: 10,
      gap: 5,
    },

    taskCardId: { fontFamily: FONT.medium, fontSize: 8, color: c.muted },

    taskCardStatus: {
      fontFamily: FONT.medium,
      fontSize: 8,
      color: isDark ? '#AAA5FF' : COLORS.blue,
    },

    emptyColumn: {
      minHeight: 70,
      justifyContent: 'center',
      alignItems: 'center',
    },

    emptyColumnText: {
      fontFamily: FONT.regular,
      color: c.muted,
      fontSize: 10,
    },

    notificationPanel: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 13,
      padding: 17,
      borderRadius: 13,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },

    notificationIcon: {
      width: 39,
      height: 39,
      borderRadius: 11,
      alignItems: 'center',
      justifyContent: 'center',
      backgroundColor: isDark ? '#332D63' : COLORS.blueSoft,
    },

    notificationIconText: {
      color: isDark ? '#AAA5FF' : COLORS.blue,
      fontSize: 18,
    },

    notificationInfo: { flex: 1 },

    backendFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 23,
    },

    backendStatus: { flexDirection: 'row', alignItems: 'center', gap: 7 },

    backendDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: COLORS.teal,
    },

    backendDotOffline: { backgroundColor: COLORS.red },
    backendDotLoading: { backgroundColor: COLORS.orange },

    backendStatusText: {
      fontFamily: FONT.regular,
      color: c.muted,
      fontSize: 10,
      textTransform: 'capitalize',
    },

    refreshText: {
      fontFamily: FONT.medium,
      color: isDark ? '#AAA5FF' : COLORS.blue,
      fontSize: 10,
    },

    footer: {
      fontFamily: FONT.regular,
      color: c.muted,
      fontSize: 10,
      marginTop: 20,
    },
  });
}


import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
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
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  bold: 'Inter_700Bold',
};

const COLORS = {
  primary: '#6955E8',
  primaryDark: '#5743D5',
  primaryLight: '#EFECFF',
  accent: '#8978F5',
  teal: '#299B75',
  tealSoft: '#E5F6EF',
  orange: '#D99428',
  orangeSoft: '#FFF3DB',
  red: '#D9535D',
  redSoft: '#FDEBED',
  white: '#FFFFFF',
  neutral: '#C9CBD7',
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
  const { user, isLoading } = useAuth();
  const { isDark } = useTheme();

  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const [healthStatus, setHealthStatus] =
    useState<HealthStatus>('loading');

  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [selectedWorkspace, setSelectedWorkspace] =
    useState<Workspace | null>(null);
  const [workspaceLoading, setWorkspaceLoading] = useState(false);
  const [workspaceError, setWorkspaceError] = useState<string | null>(null);
  const [workspacePickerOpen, setWorkspacePickerOpen] = useState(false);

  const firstName = user?.full_name?.split(' ')[0] ?? '';

  const isAdmin = user?.role?.toLowerCase() === 'admin';
  const isManager = user?.role?.toLowerCase() === 'manager';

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
  }, [user]);

  useEffect(() => {
    loadWorkspaces();
  }, [loadWorkspaces]);

  const selectWorkspace = useCallback((workspace: Workspace) => {
    setSelectedWorkspace(workspace);
    setWorkspacePickerOpen(false);
  }, []);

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
        <ActivityIndicator size="large" color={COLORS.primary} />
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
      <ScrollView
        style={styles.dashboardScroll}
        contentContainerStyle={styles.dashboardContent}
        showsVerticalScrollIndicator={false}
      >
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

        {isManager ? <ManagerDashboard /> : <DeveloperDashboard />}

        <View style={styles.backendFooter}>
          <BackendStatus status={healthStatus} />

          <Pressable onPress={checkBackend}>
            <Text style={styles.refreshText}>Refresh status</Text>
          </Pressable>
        </View>

        <Text style={styles.footer}>
          Orbit Copyright {new Date().getFullYear()}
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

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
            <ActivityIndicator size="small" color={COLORS.primary} />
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
          {isOpen ? 'Close' : 'Open'}
        </Text>
      </Pressable>

      {isOpen && (
        <View style={styles.workspaceDropdown}>
          {loading ? (
            <View style={styles.workspaceMessage}>
              <ActivityIndicator size="small" color={COLORS.primary} />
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
                <Text style={styles.workspaceRetryText}>Try again</Text>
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
        <MetricCard
          label="Total tasks"
          value="24"
          note="Across all projects"
          accent="blue"
          trend="+12%"
        />
        <MetricCard
          label="In progress"
          value="07"
          note="Currently being worked on"
          accent="teal"
          trend="Active"
        />
        <MetricCard
          label="Completed"
          value="08"
          note="Tasks successfully finished"
          accent="orange"
          trend="+8%"
        />
        <MetricCard
          label="Overdue tasks"
          value="04"
          note="Need your attention"
          accent="red"
          trend="Action needed"
        />
      </View>

      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionHeading}>Project analytics</Text>
          <Text style={styles.sectionSubheading}>
            Track your sprint and task performance
          </Text>
        </View>

        <View style={styles.periodPill}>
          <Text style={styles.periodText}>This sprint</Text>
        </View>
      </View>

      <View style={styles.chartsGrid}>
        <View style={[styles.panel, styles.burndownPanel]}>
          <View style={styles.panelHeader}>
            <View>
              <Text style={styles.panelTitle}>Sprint progress</Text>
              <Text style={styles.panelSubtitle}>
                Sprint 02 - Dec 14 to Dec 27
              </Text>
            </View>
          </View>

          <View style={styles.sprintSummary}>
            <Text style={styles.sprintPercentage}>67%</Text>

            <View style={styles.sprintSummaryText}>
              <Text style={styles.sprintSummaryTitle}>
                Sprint completed
              </Text>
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
              <Text style={styles.panelSubtitle}>
                All workspace tasks
              </Text>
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
            <StatusLegend
              color={COLORS.primary}
              label="In progress"
              value="7"
            />
            <StatusLegend color={COLORS.neutral} label="To do" value="9" />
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

          <TaskRow
            title="Update notification preferences"
            project="Mobile App Redesign"
            initials="MP"
            date="Dec 16"
            color="#E9E5FF"
          />
          <TaskRow
            title="Fix onboarding layout on iOS"
            project="Mobile App Redesign"
            initials="JW"
            date="Dec 17"
            color="#E5F6EF"
          />
          <TaskRow
            title="Create Kanban API endpoint"
            project="Mobile App Redesign"
            initials="SB"
            date="Dec 18"
            color="#FFF3DB"
          />
        </View>

        <View style={[styles.panel, styles.bottomPanel]}>
          <View style={styles.panelHeader}>
            <View>
              <Text style={styles.panelTitle}>GitHub activity</Text>
              <Text style={styles.panelSubtitle}>
                Latest updates from your team
              </Text>
            </View>
          </View>

          <ActivityRow
            title="Add authentication middleware"
            subtitle="Sara Benali - 2 hours ago"
            status="Merged"
          />
          <ActivityRow
            title="Update Kanban board styles"
            subtitle="James Wilson - 4 hours ago"
            status="Commit"
          />
          <ActivityRow
            title="Fix mobile navigation overflow"
            subtitle="Maya Patel - Yesterday"
            status="Open"
          />
        </View>
      </View>
    </>
  );
}

function DeveloperDashboard() {
  const { isDark } = useTheme();
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const columns: TaskStatus[] = ['To do', 'In progress', 'Done'];
  const [selectedFilter, setSelectedFilter] = useState('All');

  const tasks = DEVELOPER_TASKS.filter((task) => {
    if (selectedFilter === 'All') return true;
    return task.priority === selectedFilter;
  });

  const todoCount = DEVELOPER_TASKS.filter(
    (task) => task.status === 'To do'
  ).length;

  const progressCount = DEVELOPER_TASKS.filter(
    (task) => task.status === 'In progress'
  ).length;

  const doneCount = DEVELOPER_TASKS.filter(
    (task) => task.status === 'Done'
  ).length;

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
        <MetricCard
          label="My tasks"
          value={String(DEVELOPER_TASKS.length).padStart(2, '0')}
          note="Assigned to you"
          accent="blue"
          trend="Assigned"
        />
        <MetricCard
          label="In progress"
          value={String(progressCount).padStart(2, '0')}
          note="Currently working on"
          accent="teal"
          trend="Active"
        />
        <MetricCard
          label="Completed"
          value={String(doneCount).padStart(2, '0')}
          note="Successfully finished"
          accent="orange"
          trend="Done"
        />
      </View>

      <View style={[styles.panel, styles.developerSprintPanel]}>
        <View style={styles.panelHeader}>
          <View>
            <Text style={styles.panelTitle}>My current sprint</Text>
            <Text style={styles.panelSubtitle}>
              Sprint 02 - Dec 14 to Dec 27
            </Text>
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
            <Text style={styles.sprintSummaryTitle}>
              Personal sprint progress
            </Text>
            <Text style={styles.sprintSummaryCaption}>
              {doneCount} of {DEVELOPER_TASKS.length} tasks completed
            </Text>
          </View>
        </View>

        <View style={styles.progressTrack}>
          <View
            style={[
              styles.progressFill,
              {
                width: `${(doneCount / DEVELOPER_TASKS.length) * 100}%`,
              },
            ]}
          />
        </View>

        <View style={styles.sprintStats}>
          <View style={styles.sprintStat}>
            <View
              style={[styles.legendDot, { backgroundColor: COLORS.neutral }]}
            />
            <Text style={styles.sprintStatText}>
              To do: {todoCount}
            </Text>
          </View>

          <View style={styles.sprintStat}>
            <View
              style={[
                styles.legendDot,
                { backgroundColor: COLORS.primary },
              ]}
            />
            <Text style={styles.sprintStatText}>
              In progress: {progressCount}
            </Text>
          </View>

          <View style={styles.sprintStat}>
            <View
              style={[
                styles.legendDot,
                { backgroundColor: COLORS.teal },
              ]}
            />
            <Text style={styles.sprintStatText}>
              Done: {doneCount}
            </Text>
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
                selectedFilter === filter &&
                  styles.filterButtonTextActive,
              ]}
            >
              {filter}
            </Text>
          </Pressable>
        ))}
      </View>

      <View style={styles.kanbanGrid}>
        {columns.map((column) => {
          const columnTasks = tasks.filter(
            (task) => task.status === column
          );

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
                <Text style={styles.kanbanCount}>
                  {columnTasks.length}
                </Text>
              </View>

              {columnTasks.length === 0 ? (
                <View style={styles.emptyColumn}>
                  <Text style={styles.emptyColumnText}>
                    No tasks here
                  </Text>
                </View>
              ) : (
                columnTasks.map((task) => (
                  <View key={task.id} style={styles.developerTaskCard}>
                    <View style={styles.developerTaskTop}>
                      <Text
                        style={[
                          styles.priorityBadge,
                          task.priority === 'High' &&
                            styles.priorityHigh,
                          task.priority === 'Medium' &&
                            styles.priorityMedium,
                          task.priority === 'Low' &&
                            styles.priorityLow,
                        ]}
                      >
                        {task.priority}
                      </Text>
                    </View>

                    <Text style={styles.developerTaskTitle}>
                      {task.title}
                    </Text>

                    <Text style={styles.developerTaskProject}>
                      {task.project}
                    </Text>

                    <View style={styles.developerTaskFooter}>
                      <Text style={styles.taskCardId}>
                        TASK-{task.id}
                      </Text>
                      <Text style={styles.taskCardStatus}>
                        {task.status}
                      </Text>
                    </View>
                  </View>
                ))
              )}
            </View>
          );
        })}
      </View>

      <View style={styles.notificationPanel}>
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

function MetricCard({
  label,
  value,
  note,
  accent,
  trend,
}: {
  label: string;
  value: string;
  note: string;
  accent: 'blue' | 'teal' | 'orange' | 'red';
  trend: string;
}) {
  const { isDark } = useTheme();
  const styles = useMemo(() => createStyles(isDark), [isDark]);

  const trendColor = {
    blue: COLORS.primary,
    teal: COLORS.teal,
    orange: COLORS.orange,
    red: COLORS.red,
  }[accent];

  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricLabel}>{label}</Text>

      <Text style={styles.metricValue}>{value}</Text>

      <View style={styles.metricBottom}>
        <Text style={styles.metricNote}>{note}</Text>
        <Text style={[styles.metricTrend, { color: trendColor }]}>
          {trend}
        </Text>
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
        <Text style={styles.taskTitle} numberOfLines={1}>
          {title}
        </Text>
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
      <View style={styles.activityInfo}>
        <Text style={styles.activityTitle} numberOfLines={1}>
          {title}
        </Text>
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
    background: isDark ? '#151421' : '#F7F7FB',
    surface: isDark ? '#201E30' : '#FFFFFF',
    surfaceAlt: isDark ? '#29263C' : '#F1F0F8',
    text: isDark ? '#F5F3FF' : '#25243A',
    secondary: isDark ? '#C0BDD2' : '#66647A',
    muted: isDark ? '#918DA8' : '#9694A8',
    border: isDark ? '#37334B' : '#EAE9F1',
  };

  return StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: c.background,
    },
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
      color: COLORS.primary,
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
      backgroundColor: COLORS.primary,
      borderRadius: 10,
      padding: 16,
      alignItems: 'center',
      marginBottom: 12,
    },
    primaryButtonText: {
      fontFamily: FONT.medium,
      color: COLORS.white,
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
    workspacePickerContainer: {
      position: 'relative',
      zIndex: 20,
      marginBottom: 22,
    },
    workspaceSelector: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 11,
      borderWidth: 1,
      borderColor: c.border,
      borderRadius: 12,
      backgroundColor: c.surface,
    },
    workspaceSelectorPressed: {
      opacity: 0.75,
    },
    workspaceAvatar: {
      width: 34,
      height: 34,
      borderRadius: 10,
      backgroundColor: isDark ? '#332E50' : COLORS.primaryLight,
      alignItems: 'center',
      justifyContent: 'center',
    },
    workspaceAvatarText: {
      fontFamily: FONT.bold,
      color: isDark ? '#AAA0FF' : COLORS.primary,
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
      fontSize: 10,
      marginLeft: 5,
      fontFamily: FONT.medium,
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
      backgroundColor: isDark ? '#332E50' : COLORS.primaryLight,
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
      backgroundColor: isDark ? '#514A91' : '#DCD7FF',
    },
    workspaceOptionAvatarText: {
      fontFamily: FONT.bold,
      fontSize: 12,
      color: c.secondary,
    },
    workspaceOptionAvatarTextSelected: {
      color: isDark ? COLORS.white : COLORS.primary,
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
      color: isDark ? '#AAA0FF' : COLORS.primary,
    },
    workspaceOptionRole: {
      fontFamily: FONT.regular,
      fontSize: 9,
      color: c.muted,
      marginTop: 3,
      textTransform: 'capitalize',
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
      backgroundColor: isDark ? '#332E50' : COLORS.primaryLight,
    },
    workspaceRetryText: {
      fontFamily: FONT.medium,
      color: isDark ? '#AAA0FF' : COLORS.primary,
      fontSize: 10,
    },
    mobileWorkspaceContainer: {
      paddingBottom: 4,
      backgroundColor: c.background,
      zIndex: 20,
    },
    dashboardScroll: {
      flex: 1,
    },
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
      borderRadius: 20,
      backgroundColor: COLORS.primary,
      padding: 30,
      marginBottom: 29,
      overflow: 'hidden',
      position: 'relative',
      justifyContent: 'center',
    },
    bannerContent: {
      zIndex: 2,
      maxWidth: 540,
    },
    bannerEyebrow: {
      fontFamily: FONT.bold,
      color: '#E4DEFF',
      fontSize: 9,
      letterSpacing: 1.7,
      marginBottom: 12,
    },
    bannerTitle: {
      fontFamily: FONT.bold,
      color: COLORS.white,
      fontSize: 28,
      letterSpacing: -0.6,
    },
    bannerDescription: {
      fontFamily: FONT.regular,
      color: '#E9E5FF',
      fontSize: 12,
      marginTop: 9,
    },
    bannerDecorationOne: {
      position: 'absolute',
      width: 260,
      height: 260,
      borderRadius: 130,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.16)',
      right: 80,
      top: -110,
    },
    bannerDecorationTwo: {
      position: 'absolute',
      width: 210,
      height: 210,
      borderRadius: 105,
      borderWidth: 1,
      borderColor: 'rgba(255,255,255,0.16)',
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
      borderRadius: 15,
      padding: 17,
      minHeight: 140,
      shadowColor: isDark ? '#000000' : '#29234D',
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: isDark ? 0.12 : 0.035,
      shadowRadius: 12,
      elevation: 2,
    },
    metricLabel: {
      fontFamily: FONT.medium,
      fontSize: 11,
      color: c.secondary,
    },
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
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 9,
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
      borderRadius: 16,
      padding: 19,
      shadowColor: isDark ? '#000000' : '#29234D',
      shadowOffset: { width: 0, height: 3 },
      shadowOpacity: isDark ? 0.12 : 0.025,
      shadowRadius: 10,
      elevation: 1,
    },
    burndownPanel: {
      flex: 1.55,
      minWidth: 280,
      minHeight: 340,
    },
    statusPanel: {
      flex: 1,
      minWidth: 240,
      minHeight: 340,
    },
    panelHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 17,
    },
    panelTitle: {
      fontFamily: FONT.bold,
      color: c.text,
      fontSize: 13,
    },
    panelSubtitle: {
      fontFamily: FONT.regular,
      color: c.muted,
      fontSize: 10,
      marginTop: 5,
    },
    sprintSummary: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 12,
      marginBottom: 12,
    },
    sprintPercentage: {
      fontFamily: FONT.bold,
      fontSize: 28,
      color: COLORS.primary,
    },
    sprintSummaryText: {
      gap: 4,
    },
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
      height: 7,
      backgroundColor: c.surfaceAlt,
      borderRadius: 4,
      overflow: 'hidden',
      marginBottom: 12,
    },
    progressFill: {
      width: '67%',
      height: '100%',
      backgroundColor: COLORS.primary,
      borderRadius: 4,
    },
    chart: {
      height: 126,
      flexDirection: 'row',
      marginTop: 9,
    },
    chartYAxis: {
      width: 24,
      justifyContent: 'space-between',
      paddingBottom: 1,
    },
    axisLabel: {
      fontFamily: FONT.regular,
      fontSize: 9,
      color: c.muted,
    },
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
    chartBarColumn: {
      width: '8%',
      height: '100%',
      justifyContent: 'flex-end',
    },
    chartBar: {
      width: '100%',
      backgroundColor: COLORS.primary,
      borderTopLeftRadius: 5,
      borderTopRightRadius: 5,
      opacity: 0.78,
    },
    chartBarLast: {
      backgroundColor: COLORS.accent,
      opacity: 1,
    },
    chartDates: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginLeft: 24,
      marginTop: 8,
    },
    donutArea: {
      alignItems: 'center',
      justifyContent: 'center',
      paddingVertical: 5,
    },
    donut: {
      width: 139,
      height: 139,
      borderRadius: 70,
      borderWidth: 16,
      borderColor: COLORS.primary,
      borderTopColor: COLORS.teal,
      borderLeftColor: COLORS.teal,
      borderRightColor: COLORS.neutral,
      alignItems: 'center',
      justifyContent: 'center',
      transform: [{ rotate: '-35deg' }],
    },
    donutInner: {
      alignItems: 'center',
      transform: [{ rotate: '35deg' }],
    },
    donutValue: {
      fontFamily: FONT.bold,
      fontSize: 25,
      color: c.text,
    },
    donutLabel: {
      fontFamily: FONT.regular,
      fontSize: 9,
      color: c.muted,
      marginTop: 3,
    },
    statusLegend: {
      gap: 10,
      marginTop: 12,
    },
    statusLegendRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 9,
    },
    legendDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    statusLegendText: {
      fontFamily: FONT.regular,
      color: c.secondary,
      fontSize: 10,
      flex: 1,
    },
    statusLegendValue: {
      fontFamily: FONT.bold,
      color: c.text,
      fontSize: 10,
    },
    bottomGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 15,
    },
    bottomPanel: {
      flex: 1,
      minWidth: 280,
      padding: 19,
    },
    overdueBadge: {
      backgroundColor: isDark ? '#48272D' : COLORS.redSoft,
      borderRadius: 7,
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
    taskInfo: {
      flex: 1,
      minWidth: 0,
    },
    taskTitle: {
      fontFamily: FONT.medium,
      fontSize: 10,
      color: c.text,
    },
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
    taskInitials: {
      fontFamily: FONT.bold,
      fontSize: 9,
      color: '#55516F',
    },
    taskDate: {
      fontFamily: FONT.medium,
      color: COLORS.red,
      fontSize: 9,
    },
    activityRow: {
      minHeight: 62,
      borderBottomWidth: 1,
      borderBottomColor: c.border,
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    activityInfo: {
      flex: 1,
      minWidth: 0,
    },
    activityTitle: {
      fontFamily: FONT.medium,
      fontSize: 10,
      color: c.text,
    },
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
      color: isDark ? '#AAA0FF' : COLORS.primary,
    },
    developerSprintPanel: {
      marginBottom: 29,
    },
    sprintTag: {
      backgroundColor: isDark ? '#193D34' : COLORS.tealSoft,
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
    sprintStat: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    sprintStatText: {
      fontFamily: FONT.medium,
      fontSize: 10,
      color: c.secondary,
    },
    filterRow: {
      flexDirection: 'row',
      gap: 8,
      marginBottom: 15,
    },
    filterButton: {
      paddingHorizontal: 15,
      paddingVertical: 8,
      borderRadius: 9,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    filterButtonActive: {
      backgroundColor: isDark ? '#332E50' : COLORS.primaryLight,
      borderColor: isDark ? '#514A91' : '#D8D2FF',
    },
    filterButtonText: {
      fontFamily: FONT.medium,
      fontSize: 10,
      color: c.secondary,
    },
    filterButtonTextActive: {
      color: isDark ? '#AAA0FF' : COLORS.primary,
    },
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
      borderRadius: 13,
      backgroundColor: c.surfaceAlt,
    },
    kanbanColumnHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 8,
      marginBottom: 12,
      paddingHorizontal: 3,
    },
    kanbanColumnDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
    },
    todoDot: {
      backgroundColor: '#A0A4B5',
    },
    progressDot: {
      backgroundColor: COLORS.primary,
    },
    doneDot: {
      backgroundColor: COLORS.teal,
    },
    kanbanColumnTitle: {
      fontFamily: FONT.bold,
      fontSize: 11,
      color: c.text,
      flex: 1,
    },
    kanbanCount: {
      fontFamily: FONT.medium,
      fontSize: 10,
      color: c.muted,
    },
    developerTaskCard: {
      backgroundColor: c.surface,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: c.border,
      padding: 13,
      marginBottom: 10,
      shadowColor: isDark ? '#000000' : '#29234D',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: isDark ? 0.1 : 0.025,
      shadowRadius: 6,
      elevation: 1,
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
      backgroundColor: isDark ? '#48272D' : COLORS.redSoft,
    },
    priorityMedium: {
      color: COLORS.orange,
      backgroundColor: isDark ? '#44351D' : COLORS.orangeSoft,
    },
    priorityLow: {
      color: COLORS.teal,
      backgroundColor: isDark ? '#193D34' : COLORS.tealSoft,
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
    taskCardId: {
      fontFamily: FONT.medium,
      fontSize: 8,
      color: c.muted,
    },
    taskCardStatus: {
      fontFamily: FONT.medium,
      fontSize: 8,
      color: isDark ? '#AAA0FF' : COLORS.primary,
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
      borderRadius: 14,
      backgroundColor: c.surface,
      borderWidth: 1,
      borderColor: c.border,
    },
    notificationInfo: {
      flex: 1,
    },
    backendFooter: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 23,
    },
    backendStatus: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 7,
    },
    backendDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: COLORS.teal,
    },
    backendDotOffline: {
      backgroundColor: COLORS.red,
    },
    backendDotLoading: {
      backgroundColor: COLORS.orange,
    },
    backendStatusText: {
      fontFamily: FONT.regular,
      color: c.muted,
      fontSize: 10,
      textTransform: 'capitalize',
    },
    refreshText: {
      fontFamily: FONT.medium,
      color: isDark ? '#AAA0FF' : COLORS.primary,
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

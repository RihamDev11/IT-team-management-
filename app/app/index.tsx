
import { useCallback, useEffect, useState } from 'react';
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
import { Link } from 'expo-router';

import { useAuth } from '@/context/AuthContext';
import { fetchHealth } from '@/services/api';

const COLORS = {
  background: '#F4F0EB',
  surface: '#FFFFFF',
  primary: '#3730AA',
  primaryDark: '#16115E',
  primaryLight: '#EAE9F7',
  accent: '#FF653F',
  accentLight: '#FFF0EB',
  highlight: '#FFC85C',
  text: '#16115E',
  muted: '#777783',
  border: '#E5DED8',
  green: '#547A69',
  greenLight: '#E9EFEA',
  red: '#FF653F',
  redLight: '#FFF0EB',
  yellow: '#FFC85C',
  gray: '#C9C5C2',
};

const FONT = {
  regular: 'Roboto_400Regular',
  medium: 'Roboto_700Bold',
  bold: 'Roboto_900Black',
};

type HealthStatus = 'loading' | 'online' | 'offline';

export default function HomeScreen() {
  const { user, isLoading, logout } = useAuth();
  const { width } = useWindowDimensions();

  const [healthStatus, setHealthStatus] =
    useState<HealthStatus>('loading');

  const isDesktop = width >= 1000;
  const isTablet = width >= 650;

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

  if (isLoading) {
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
          <Text style={styles.logo}>Orbit</Text>

          <Text style={styles.authTitle}>
            Manage your projects in one place.
          </Text>

          <Text style={styles.authDescription}>
            Plan work, organize tasks, and collaborate with your team
            using Orbit.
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

          <View style={styles.authBackend}>
            <View
              style={[
                styles.backendDot,
                healthStatus === 'offline' && styles.backendDotOffline,
                healthStatus === 'loading' && styles.backendDotLoading,
              ]}
            />
            <Text style={styles.backendStatus}>
              Backend {healthStatus}
            </Text>
          </View>
        </View>
      </SafeAreaView>
    );
  }

  const firstName = user.full_name.split(' ')[0];

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.app}>
        {isDesktop && (
          <View style={styles.sidebar}>
            <View style={styles.brand}>
              <Text style={styles.brandName}>Orbit</Text>
            </View>

            <View style={styles.workspaceSelector}>
              <View style={styles.workspaceAvatar}>
                <Text style={styles.workspaceAvatarText}>A</Text>
              </View>

              <View style={styles.workspaceInfo}>
                <Text style={styles.workspaceName}>My Workspace</Text>
                <Text style={styles.workspaceSubtitle}>
                  Team workspace
                </Text>
              </View>

              <Text style={styles.chevron}>⌄</Text>
            </View>

            <Text style={styles.navLabel}>Workspace</Text>

            <NavItem label="Dashboard" active />

            <Link href="/workspaces" asChild>
              <Pressable>
                <NavItem label="Workspaces" />
              </Pressable>
            </Link>

            <NavItem label="All tasks" />
            <NavItem label="Sprints" />
            <NavItem label="GitHub activity" />
            <NavItem label="Members" />
            <NavItem label="Settings" />

            <View style={styles.sidebarBottom}>
              <Pressable onPress={logout}>
                <Text style={styles.logoutText}>Sign out</Text>
              </Pressable>
            </View>
          </View>
        )}

        <View style={styles.main}>
          <View style={styles.topBar}>
            <View style={styles.breadcrumbs}>
              <Text style={styles.breadcrumbMuted}>
                My Workspace
              </Text>
              <Text style={styles.breadcrumbSeparator}>/</Text>
              <Text style={styles.breadcrumbCurrent}>Dashboard</Text>
            </View>

            <View style={styles.topActions}>
              {isTablet && (
                <View style={styles.searchPlaceholder}>
                  <Text style={styles.searchText}>
                    Search projects and tasks
                  </Text>
                </View>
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
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.mobileNav}
              contentContainerStyle={styles.mobileNavContent}
            >
              <NavItem label="Dashboard" active />

              <Link href="/workspaces" asChild>
                <Pressable>
                  <NavItem label="Workspaces" />
                </Pressable>
              </Link>

              <NavItem label="Tasks" />
              <NavItem label="Sprints" />
            </ScrollView>
          )}

          <ScrollView
            style={styles.dashboardScroll}
            contentContainerStyle={styles.dashboardContent}
            showsVerticalScrollIndicator={false}
          >
            <View style={styles.pageHeading}>
              <View>
                <Text style={styles.pageTitle}>Dashboard</Text>
                <Text style={styles.pageDescription}>
                  Welcome back, {firstName}. Here's your workspace overview.
                </Text>
              </View>
            </View>

            <View style={styles.sectionHeader}>
              <Text style={styles.sectionHeading}>Overview</Text>
              <Text style={styles.dateText}>
                Sunday, December 20, 2026
              </Text>
            </View>

            <View
              style={[
                styles.metricsGrid,
                !isTablet && styles.metricsGridMobile,
              ]}
            >
              <MetricCard
                label="Total tasks"
                value="24"
                description="Across all projects"
              />

              <MetricCard
                label="In progress"
                value="7"
                description="Currently being worked on"
              />

              <MetricCard
                label="Overdue tasks"
                value="4"
                description="Past their due date"
                valueColor={COLORS.accent}
              />

              <MetricCard
                label="Sprint progress"
                value="67%"
                description="8 of 12 tasks completed"
              />
            </View>

            <View
              style={[
                styles.chartsGrid,
                !isDesktop && styles.chartsGridMobile,
              ]}
            >
              <View style={[styles.panel, styles.burndownPanel]}>
                <Text style={styles.panelTitle}>Sprint burndown</Text>
                <Text style={styles.panelSubtitle}>
                  Sprint 2 · Dec 14 – Dec 27
                </Text>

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
                        style={[
                          styles.gridLine,
                          { top: `${position}%` },
                        ]}
                      />
                    ))}

                    <View style={styles.chartBars}>
                      {[100, 83, 67, 50, 33, 25, 0].map(
                        (height, index) => (
                          <View
                            key={index}
                            style={styles.chartBarColumn}
                          >
                            <View
                              style={[
                                styles.chartBar,
                                { height: `${height}%` },
                              ]}
                            />
                          </View>
                        )
                      )}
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

                <View style={styles.chartLegend}>
                  <Text style={styles.legendPrimary}>━ Remaining</Text>
                  <Text style={styles.legendGray}>┄ Ideal</Text>
                </View>
              </View>

              <View style={[styles.panel, styles.statusPanel]}>
                <Text style={styles.panelTitle}>Task status</Text>
                <Text style={styles.panelSubtitle}>
                  Breakdown across all projects
                </Text>

                <View style={styles.statusChartContent}>
                  <View style={styles.donut}>
                    <View style={styles.donutInner}>
                      <Text style={styles.donutValue}>24</Text>
                      <Text style={styles.donutLabel}>Total tasks</Text>
                    </View>
                  </View>

                  <View style={styles.statusLegend}>
                    <StatusLegend
                      color={COLORS.green}
                      label="Done"
                      value="8"
                    />
                    <StatusLegend
                      color={COLORS.primary}
                      label="In progress"
                      value="7"
                    />
                    <StatusLegend
                      color={COLORS.gray}
                      label="To do"
                      value="9"
                    />
                  </View>
                </View>

                <View style={styles.panelFooter}>
                  <Text style={styles.panelFooterText}>
                    All workspace tasks
                  </Text>
                  <Text style={styles.viewLink}>View tasks →</Text>
                </View>
              </View>
            </View>

            <View
              style={[
                styles.bottomGrid,
                !isDesktop && styles.bottomGridMobile,
              ]}
            >
              <View style={[styles.panel, styles.bottomPanel]}>
                <View style={styles.panelHeader}>
                  <Text style={styles.panelTitle}>Overdue tasks</Text>
                  <Text style={styles.overdueCount}>4</Text>
                </View>

                <TaskRow
                  title="Update notification preferences"
                  project="Mobile App Redesign"
                  initials="MP"
                  date="Dec 16"
                />

                <TaskRow
                  title="Fix onboarding layout on iOS"
                  project="Mobile App Redesign"
                  initials="JW"
                  date="Dec 17"
                />

                <TaskRow
                  title="Create Kanban API endpoint"
                  project="Mobile App Redesign"
                  initials="SB"
                  date="Dec 18"
                />
              </View>

              <View style={[styles.panel, styles.bottomPanel]}>
                <Text style={styles.panelTitle}>
                  Recent GitHub activity
                </Text>

                <ActivityRow
                  title="Add authentication middleware"
                  subtitle="Sara Benali · 2 hours ago"
                  status="Merged"
                />

                <ActivityRow
                  title="Update Kanban board styles"
                  subtitle="James Wilson · 4 hours ago"
                  status="Commit"
                />

                <ActivityRow
                  title="Fix mobile navigation overflow"
                  subtitle="Maya Patel · Yesterday"
                  status="Open"
                />
              </View>
            </View>

            <View style={styles.backendFooter}>
              <View
                style={[
                  styles.backendDot,
                  healthStatus === 'offline' && styles.backendDotOffline,
                  healthStatus === 'loading' && styles.backendDotLoading,
                ]}
              />

              <Text style={styles.backendFooterText}>
                Backend {healthStatus}
              </Text>

              <Pressable onPress={checkBackend}>
                <Text style={styles.refreshText}>Refresh</Text>
              </Pressable>
            </View>

            <Text style={styles.footer}>Orbit © 2026</Text>
          </ScrollView>
        </View>
      </View>
    </SafeAreaView>
  );
}

function NavItem({
  label,
  active = false,
}: {
  label: string;
  active?: boolean;
}) {
  return (
    <View style={[styles.navItem, active && styles.navItemActive]}>
      <Text style={[styles.navText, active && styles.navTextActive]}>
        {label}
      </Text>
    </View>
  );
}

function MetricCard({
  label,
  value,
  description,
  valueColor = COLORS.text,
}: {
  label: string;
  value: string;
  description: string;
  valueColor?: string;
}) {
  return (
    <View style={styles.metricCard}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text style={[styles.metricValue, { color: valueColor }]}>
        {value}
      </Text>
      <Text style={styles.metricDescription}>{description}</Text>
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
}: {
  title: string;
  project: string;
  initials: string;
  date: string;
}) {
  return (
    <View style={styles.taskRow}>
      <View style={styles.taskInfo}>
        <Text style={styles.taskTitle}>{title}</Text>
        <Text style={styles.taskProject}>{project}</Text>
      </View>

      <Text style={styles.taskInitials}>{initials}</Text>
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
  return (
    <View style={styles.activityRow}>
      <View style={styles.activityInfo}>
        <Text style={styles.activityTitle}>{title}</Text>
        <Text style={styles.activitySubtitle}>{subtitle}</Text>
      </View>

      <Text style={styles.activityStatus}>{status}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  app: {
    flex: 1,
    flexDirection: 'row',
  },
  loadingScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
  },
  authScreen: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: COLORS.background,
    padding: 24,
  },
  authCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.surface,
    padding: 32,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  logo: {
    fontFamily: FONT.bold,
    fontSize: 26,
    color: COLORS.primary,
    marginBottom: 36,
  },
  authTitle: {
    fontFamily: FONT.bold,
    fontSize: 27,
    color: COLORS.text,
    lineHeight: 35,
  },
  authDescription: {
    fontFamily: FONT.regular,
    fontSize: 14,
    color: COLORS.muted,
    lineHeight: 23,
    marginTop: 12,
    marginBottom: 28,
  },
  primaryButton: {
    backgroundColor: COLORS.primary,
    borderRadius: 6,
    padding: 15,
    alignItems: 'center',
    marginBottom: 12,
  },
  primaryButtonText: {
    fontFamily: FONT.medium,
    color: COLORS.surface,
    fontSize: 14,
  },
  secondaryButton: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    padding: 15,
    alignItems: 'center',
  },
  secondaryButtonText: {
    fontFamily: FONT.medium,
    color: COLORS.text,
    fontSize: 14,
  },
  authBackend: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 28,
  },
  backendStatus: {
    fontFamily: FONT.regular,
    color: COLORS.muted,
    fontSize: 12,
    textTransform: 'capitalize',
  },
  sidebar: {
    width: 224,
    backgroundColor: COLORS.surface,
    borderRightWidth: 1,
    borderRightColor: COLORS.border,
    padding: 20,
  },
  brand: {
    height: 44,
    justifyContent: 'center',
    marginBottom: 24,
  },
  brandName: {
    fontFamily: FONT.bold,
    fontSize: 23,
    color: COLORS.primary,
  },
  workspaceSelector: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 12,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 6,
    marginBottom: 28,
  },
  workspaceAvatar: {
    width: 30,
    height: 30,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderRadius: 5,
  },
  workspaceAvatarText: {
    fontFamily: FONT.bold,
    color: COLORS.primary,
  },
  workspaceInfo: {
    flex: 1,
    marginLeft: 10,
  },
  workspaceName: {
    fontFamily: FONT.medium,
    fontSize: 12,
    color: COLORS.text,
  },
  workspaceSubtitle: {
    fontFamily: FONT.regular,
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 3,
  },
  chevron: {
    fontFamily: FONT.medium,
    color: COLORS.muted,
  },
  navLabel: {
    fontFamily: FONT.medium,
    color: COLORS.muted,
    fontSize: 12,
    marginBottom: 10,
    marginLeft: 8,
  },
  navItem: {
    paddingVertical: 11,
    paddingHorizontal: 10,
    borderRadius: 5,
    marginBottom: 3,
  },
  navItemActive: {
    backgroundColor: COLORS.primaryLight,
  },
  navText: {
    fontFamily: FONT.medium,
    fontSize: 13,
    color: COLORS.muted,
  },
  navTextActive: {
    color: COLORS.primary,
  },
  sidebarBottom: {
    marginTop: 'auto',
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 18,
  },
  logoutText: {
    fontFamily: FONT.medium,
    color: COLORS.accent,
    fontSize: 13,
  },
  main: {
    flex: 1,
    minWidth: 0,
  },
  topBar: {
    height: 64,
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
  },
  breadcrumbs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  breadcrumbMuted: {
    fontFamily: FONT.regular,
    fontSize: 12,
    color: COLORS.muted,
  },
  breadcrumbSeparator: {
    fontFamily: FONT.regular,
    color: COLORS.muted,
  },
  breadcrumbCurrent: {
    fontFamily: FONT.medium,
    fontSize: 12,
    color: COLORS.text,
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
  },
  searchPlaceholder: {
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 5,
    paddingVertical: 9,
    paddingHorizontal: 12,
    minWidth: 190,
  },
  searchText: {
    fontFamily: FONT.regular,
    color: COLORS.muted,
    fontSize: 12,
  },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  profileAvatar: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: COLORS.highlight,
    justifyContent: 'center',
    alignItems: 'center',
  },
  profileAvatarText: {
    fontFamily: FONT.bold,
    color: COLORS.text,
    fontSize: 12,
  },
  profileName: {
    fontFamily: FONT.medium,
    color: COLORS.text,
    fontSize: 12,
  },
  profileRole: {
    fontFamily: FONT.regular,
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 3,
    textTransform: 'capitalize',
  },
  mobileNav: {
    backgroundColor: COLORS.surface,
    maxHeight: 49,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  mobileNavContent: {
    alignItems: 'center',
    paddingHorizontal: 12,
  },
  dashboardScroll: {
    flex: 1,
  },
  dashboardContent: {
    padding: 24,
    maxWidth: 1450,
    width: '100%',
    alignSelf: 'center',
  },
  pageHeading: {
    marginBottom: 32,
  },
  pageTitle: {
    fontFamily: FONT.bold,
    fontSize: 28,
    color: COLORS.text,
  },
  pageDescription: {
    fontFamily: FONT.regular,
    fontSize: 13,
    color: COLORS.muted,
    marginTop: 8,
    lineHeight: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionHeading: {
    fontFamily: FONT.bold,
    fontSize: 16,
    color: COLORS.text,
  },
  dateText: {
    fontFamily: FONT.regular,
    color: COLORS.muted,
    fontSize: 12,
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  metricsGridMobile: {
    gap: 8,
  },
  metricCard: {
    flexGrow: 1,
    flexBasis: '22%',
    minWidth: 135,
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 7,
    padding: 16,
    minHeight: 125,
  },
  metricLabel: {
    fontFamily: FONT.medium,
    color: COLORS.muted,
    fontSize: 12,
  },
  metricValue: {
    fontFamily: FONT.bold,
    fontSize: 27,
    marginTop: 16,
  },
  metricDescription: {
    fontFamily: FONT.regular,
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 5,
  },
  chartsGrid: {
    flexDirection: 'row',
    gap: 16,
    marginBottom: 16,
  },
  chartsGridMobile: {
    flexDirection: 'column',
  },
  panel: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 7,
    padding: 18,
  },
  burndownPanel: {
    flex: 1.6,
    minWidth: 0,
    minHeight: 285,
  },
  statusPanel: {
    flex: 1,
    minWidth: 0,
    minHeight: 285,
  },
  panelTitle: {
    fontFamily: FONT.medium,
    color: COLORS.text,
    fontSize: 14,
  },
  panelSubtitle: {
    fontFamily: FONT.regular,
    color: COLORS.muted,
    fontSize: 12,
    marginTop: 6,
  },
  chart: {
    height: 155,
    flexDirection: 'row',
    marginTop: 20,
  },
  chartYAxis: {
    width: 26,
    justifyContent: 'space-between',
    paddingBottom: 1,
  },
  axisLabel: {
    fontFamily: FONT.regular,
    fontSize: 10,
    color: COLORS.muted,
  },
  chartArea: {
    flex: 1,
    position: 'relative',
    justifyContent: 'flex-end',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    borderTopWidth: 1,
    borderColor: COLORS.border,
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
    width: '9%',
    height: '100%',
    justifyContent: 'flex-end',
  },
  chartBar: {
    width: '100%',
    backgroundColor: COLORS.primary,
    borderTopLeftRadius: 3,
    borderTopRightRadius: 3,
    opacity: 0.9,
  },
  chartDates: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginLeft: 26,
    marginTop: 8,
  },
  chartLegend: {
    flexDirection: 'row',
    gap: 18,
    marginTop: 16,
  },
  legendPrimary: {
    fontFamily: FONT.medium,
    color: COLORS.primary,
    fontSize: 11,
  },
  legendGray: {
    fontFamily: FONT.regular,
    color: COLORS.muted,
    fontSize: 11,
  },
  statusChartContent: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    gap: 12,
    paddingVertical: 16,
  },
  donut: {
    width: 110,
    height: 110,
    borderRadius: 55,
    borderWidth: 12,
    borderColor: COLORS.primary,
    borderTopColor: COLORS.green,
    borderLeftColor: COLORS.green,
    borderRightColor: COLORS.gray,
    alignItems: 'center',
    justifyContent: 'center',
  },
  donutInner: {
    alignItems: 'center',
  },
  donutValue: {
    fontFamily: FONT.bold,
    fontSize: 22,
    color: COLORS.text,
  },
  donutLabel: {
    fontFamily: FONT.regular,
    fontSize: 10,
    color: COLORS.muted,
  },
  statusLegend: {
    flex: 1,
    gap: 14,
  },
  statusLegendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  statusLegendText: {
    fontFamily: FONT.regular,
    color: COLORS.muted,
    fontSize: 11,
    flex: 1,
  },
  statusLegendValue: {
    fontFamily: FONT.medium,
    color: COLORS.text,
    fontSize: 12,
  },
  panelFooter: {
    borderTopWidth: 1,
    borderTopColor: COLORS.border,
    paddingTop: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  panelFooterText: {
    fontFamily: FONT.regular,
    fontSize: 11,
    color: COLORS.muted,
  },
  viewLink: {
    fontFamily: FONT.medium,
    color: COLORS.primary,
    fontSize: 11,
  },
  bottomGrid: {
    flexDirection: 'row',
    gap: 16,
  },
  bottomGridMobile: {
    flexDirection: 'column',
  },
  bottomPanel: {
    flex: 1,
    minWidth: 0,
    padding: 18,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 8,
  },
  overdueCount: {
    fontFamily: FONT.bold,
    color: COLORS.accent,
    fontSize: 13,
  },
  taskRow: {
    minHeight: 62,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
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
    fontSize: 12,
    color: COLORS.text,
  },
  taskProject: {
    fontFamily: FONT.regular,
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 5,
  },
  taskInitials: {
    fontFamily: FONT.medium,
    fontSize: 10,
    color: COLORS.primary,
    backgroundColor: COLORS.primaryLight,
    padding: 6,
    borderRadius: 4,
  },
  taskDate: {
    fontFamily: FONT.medium,
    color: COLORS.accent,
    fontSize: 10,
  },
  activityRow: {
    minHeight: 62,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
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
    fontSize: 12,
    color: COLORS.text,
  },
  activitySubtitle: {
    fontFamily: FONT.regular,
    fontSize: 11,
    color: COLORS.muted,
    marginTop: 5,
  },
  activityStatus: {
    fontFamily: FONT.medium,
    fontSize: 11,
    color: COLORS.primary,
  },
  backendFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 24,
  },
  backendDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: COLORS.green,
  },
  backendDotOffline: {
    backgroundColor: COLORS.accent,
  },
  backendDotLoading: {
    backgroundColor: COLORS.highlight,
  },
  backendFooterText: {
    fontFamily: FONT.regular,
    fontSize: 11,
    color: COLORS.muted,
    flex: 1,
    textTransform: 'capitalize',
  },
  refreshText: {
    fontFamily: FONT.medium,
    color: COLORS.primary,
    fontSize: 11,
  },
  footer: {
    fontFamily: FONT.regular,
    color: COLORS.muted,
    fontSize: 11,
    marginTop: 24,
    marginBottom: 10,
  },
});

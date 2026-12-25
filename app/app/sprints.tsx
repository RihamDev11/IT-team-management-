import { useCallback, useState } from 'react';
import { Redirect, useFocusEffect } from 'expo-router';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { fetchVisibleSprints, type ProjectSprint } from '@/services/sprintsApi';

export default function SprintsScreen() {
  const { isLoading, user } = useAuth();
  const { colors } = useTheme();
  const [sprints, setSprints] = useState<ProjectSprint[] | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);

  useFocusEffect(useCallback(() => {
    if (!user) return;
    let active = true;
    setError('');
    setSprints(null);

    fetchVisibleSprints().then(
      (items) => { if (active) setSprints(items); },
      (err) => { if (active) setError(err instanceof Error ? err.message : 'Unable to load sprints.'); },
    );

    return () => { active = false; };
  }, [user, attempt]));

  if (isLoading) return <ActivityIndicator color={colors.primary} accessibilityLabel="Loading session" />;
  if (!user) return <Redirect href="/login" />;
  if (sprints === null && !error) return <ActivityIndicator color={colors.primary} accessibilityLabel="Loading sprints" />;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      {!!error && (
        <View style={styles.status}>
          <Text accessibilityRole="alert" style={{ color: colors.text }}>{error}</Text>
          <Pressable accessibilityRole="button" onPress={() => setAttempt((value) => value + 1)}>
            <Text style={{ color: colors.primary }}>Retry</Text>
          </Pressable>
        </View>
      )}
      {sprints?.length === 0 && (
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>No project sprints yet</Text>
      )}
      {sprints?.map((sprint) => (
        <View key={sprint.id} style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Text style={{ color: colors.muted }}>{sprint.projectName}</Text>
          <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{sprint.name}</Text>
          <Text style={{ color: colors.text }}>{sprint.goal}</Text>
          <Text style={{ color: colors.muted }}>{sprint.start_date} to {sprint.end_date}</Text>
        </View>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24, gap: 12 },
  card: { width: '100%', maxWidth: 720, borderRadius: 16, borderWidth: 1, padding: 20, gap: 8 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 20 },
  status: { alignItems: 'flex-start', gap: 12 },
});

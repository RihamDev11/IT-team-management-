import { Link, Redirect } from 'expo-router';
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

type Props = { title: string; message: string };

export default function SectionEmptyState({ title, message }: Props) {
  const { isLoading, user } = useAuth();
  const { colors } = useTheme();

  if (isLoading) return <ActivityIndicator accessibilityLabel="Loading session" color={colors.primary} />;
  if (!user) return <Redirect href="/login" />;

  return (
    <ScrollView contentContainerStyle={styles.content}>
      <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>{title}</Text>
        <Text style={[styles.message, { color: colors.muted }]}>{message}</Text>
        <Link href="/" style={[styles.link, { color: colors.primary }]}>Back to dashboard</Link>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: { padding: 24 },
  card: { width: '100%', maxWidth: 640, padding: 24, borderRadius: 16, borderWidth: 1, gap: 12 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 22 },
  message: { fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 23 },
  link: { alignSelf: 'flex-start', fontFamily: 'Inter_600SemiBold', paddingVertical: 12 },
});

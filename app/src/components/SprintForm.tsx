import { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Link } from 'expo-router';

import { useTheme } from '@/context/ThemeContext';
import { createSprint, type SprintInput } from '@/services/sprintsApi';

const emptyForm: SprintInput = { name: '', goal: '', start_date: '', end_date: '' };
const fields = [
  { key: 'name', label: 'Sprint name', maxLength: 120 },
  { key: 'goal', label: 'Sprint goal', maxLength: 1000 },
  { key: 'start_date', label: 'Start date', placeholder: 'YYYY-MM-DD', maxLength: 10 },
  { key: 'end_date', label: 'End date', placeholder: 'YYYY-MM-DD', maxLength: 10 },
] as const;

export default function SprintForm({ projectId }: { projectId: number }) {
  const { colors } = useTheme();
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [createdName, setCreatedName] = useState('');
  const inFlight = useRef(false);

  const submit = async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSaving(true);
    setError('');
    setCreatedName('');
    try {
      const sprint = await createSprint(projectId, form);
      setCreatedName(sprint.name);
      setForm(emptyForm);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to create the sprint.');
    } finally {
      inFlight.current = false;
      setSaving(false);
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.text }]}>Create a sprint</Text>
      {fields.map((field) => (
        <View key={field.key} style={styles.field}>
          <Text style={{ color: colors.text }}>{field.label}</Text>
          <TextInput
            accessibilityLabel={field.label}
            editable={!saving}
            maxLength={field.maxLength}
            multiline={field.key === 'goal'}
            onChangeText={(value) => setForm((current) => ({ ...current, [field.key]: value }))}
            placeholder={'placeholder' in field ? field.placeholder : undefined}
            placeholderTextColor={colors.muted}
            style={[styles.input, { borderColor: colors.border, color: colors.text }]}
            value={form[field.key]}
          />
        </View>
      ))}
      {!!error && <Text accessibilityRole="alert" style={{ color: colors.text }}>{error}</Text>}
      {!!createdName && <Text accessibilityLiveRegion="polite" style={{ color: colors.text }}>{createdName} was created.</Text>}
      <Pressable accessibilityRole="button" disabled={saving} onPress={submit} style={[styles.action, { borderColor: colors.primary }]}>
        <Text style={{ color: colors.primary }}>{saving ? 'Creating sprint…' : 'Create sprint'}</Text>
      </Pressable>
      <Link href="/sprints" style={{ color: colors.primary }}>View sprints</Link>
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderRadius: 16, padding: 20, gap: 12 },
  title: { fontFamily: 'Inter_700Bold', fontSize: 20 },
  field: { gap: 6 },
  input: { minHeight: 44, borderWidth: 1, borderRadius: 8, padding: 10 },
  action: { alignSelf: 'flex-start', borderWidth: 1, borderRadius: 8, padding: 12 },
});

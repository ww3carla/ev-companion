import { useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useApp } from '../../state/AppContext';
import { useRepositoryQuery } from '../../state/queries';
import { ChargingSession } from '../../domain/models';
import {
  localDateInput,
  parseLocalDate,
  parseSessionForm,
} from '../../domain/sessionForm';
import { energy, money } from '../../domain/calculations';
import {
  Button,
  Card,
  ErrorText,
  Field,
  Loading,
  Screen,
  useAction,
} from '../../ui/components';
import { DateTimeField } from '../../ui/DateTimeField';
import { haptics } from '../../ui/haptics';
import { styles } from '../../ui/theme';
export function SessionScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data: saved, error } = useRepositoryQuery(
    async (r) => (id ? r.getSession(id) : null),
    [id],
  );
  if (error)
    return (
      <Screen title="Session unavailable">
        <ErrorText message={error} />
        <Button title="Back" onPress={() => router.back()} />
      </Screen>
    );
  if (saved === undefined) return <Loading />;
  return <SessionEditor id={id} saved={saved} />;
}

function SessionEditor({
  id,
  saved: found,
}: {
  id?: string;
  saved: ChargingSession | null;
}) {
  const { mutate } = useApp();
  const saved = found ?? undefined;
  const [editing, setEditing] = useState(!saved);
  const [form, setForm] = useState(() => ({
    id:
      saved?.id ??
      `session-${Date.now()}-${Math.random().toString(36).slice(2)}`,
    date: localDateInput(saved ? new Date(saved.date) : new Date()),
    locationType: saved?.locationType ?? 'Home',
    locationName: saved?.locationName ?? '',
    kwh: saved ? String(saved.energyWh / 1000) : '',
    cost: saved ? String(saved.costBani / 100) : '',
    before: saved?.before?.toString() ?? '',
    after: saved?.after?.toString() ?? '',
  }));
  const field = (key: keyof typeof form) => (value: string) =>
    setForm((v) => ({ ...v, [key]: value }));
  const action = useAction();
  const remove = () =>
    Alert.alert(
      'Delete charging session?',
      'This session will be permanently removed.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () =>
            void action.run(
              async () => {
                await mutate((r) => r.deleteSession(form.id));
                router.back();
              },
              { confirm: true },
            ),
        },
      ],
    );
  if (id && !saved)
    return (
      <Screen title="Session unavailable">
        <Text style={styles.muted}>This session no longer exists.</Text>
        <Button title="Back" onPress={() => router.back()} />
      </Screen>
    );
  return (
    <Screen
      title={
        editing ? (saved ? 'Edit charge' : 'Add a charge') : 'Charging session'
      }
      subtitle="A record of a completed charge. Your current battery stays unchanged."
    >
      {!editing && saved ? (
        <>
          <Card>
            <Text style={styles.eyebrow}>
              {saved.locationType.toUpperCase()}
            </Text>
            <Text style={styles.heading}>
              {saved.locationName || 'Charging session'}
            </Text>
            <Text style={styles.text}>
              {new Date(saved.date).toLocaleString('en-GB')}
            </Text>
            <Text style={styles.metric}>{money(saved.costBani)}</Text>
            <Text style={styles.text}>{energy(saved.energyWh)}</Text>
            <Text style={styles.muted}>
              Battery: {saved.before ?? '—'}% → {saved.after ?? '—'}%
            </Text>
          </Card>
          <Button title="Edit session" onPress={() => setEditing(true)} />
          <Button
            title="Delete session"
            secondary
            disabled={action.busy}
            onPress={remove}
          />
        </>
      ) : (
        <>
          <DateTimeField
            label="Date and time"
            testID="session-date"
            value={new Date(parseLocalDate(form.date))}
            onChange={(date) => field('date')(localDateInput(date))}
            maximumDate={new Date()}
          />
          <Text style={styles.muted}>Local time · completed sessions only</Text>
          <View style={styles.row}>
            {(['Home', 'Public', 'Work'] as const).map((type) => (
              <Button
                key={type}
                title={type}
                secondary={form.locationType !== type}
                onPress={() => {
                  haptics.selection();
                  setForm((v) => ({ ...v, locationType: type }));
                }}
              />
            ))}
          </View>
          <Field
            label="Location name (optional)"
            value={form.locationName}
            onChangeText={field('locationName')}
          />
          <Field
            label="Energy added (kWh)"
            testID="session-energy"
            value={form.kwh}
            onChangeText={field('kwh')}
            keyboardType="decimal-pad"
          />
          <Field
            label="Total cost (RON)"
            testID="session-cost"
            value={form.cost}
            onChangeText={field('cost')}
            keyboardType="decimal-pad"
          />
          <Field
            label="Battery before % (optional)"
            value={form.before}
            onChangeText={field('before')}
            keyboardType="decimal-pad"
          />
          <Field
            label="Battery after % (optional)"
            value={form.after}
            onChangeText={field('after')}
            keyboardType="decimal-pad"
          />
          <Button
            title={action.busy ? 'Saving…' : 'Save session'}
            disabled={action.busy}
            onPress={() =>
              void action.run(
                async () => {
                  const session = parseSessionForm(form);
                  await mutate((r) => r.saveSession(session));
                  router.back();
                },
                { confirm: true },
              )
            }
          />
        </>
      )}
      <ErrorText message={action.error} />
      <Button title="Back" secondary onPress={() => router.back()} />
    </Screen>
  );
}

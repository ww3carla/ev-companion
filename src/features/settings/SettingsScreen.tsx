import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../state/AppContext';
import { dateTime } from '../../domain/calculations';
import { Backup, emptyData } from '../../domain/models';
import {
  Button,
  Card,
  ErrorText,
  Screen,
  useAction,
} from '../../ui/components';
import { Appear } from '../../ui/motion';
import { styles } from '../../ui/theme';
import { exportBackup, pickBackup } from './backup';
import { stressData } from '../../data/repository';
export function SettingsScreen() {
  const { vehicle, demo, query, mutate, enterDemo, exitDemo } = useApp();
  const action = useAction();
  const [pending, setPending] = useState<Backup | null>(null);
  const [notice, setNotice] = useState('');
  const restore = () =>
    Alert.alert(
      'Replace personal data?',
      'Your car, battery reading and all charging sessions will be replaced. Backups are not merged.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Replace data',
          style: 'destructive',
          onPress: () =>
            void action.run(
              async () => {
                if (!pending || demo) return;
                await mutate((r) => r.replace(pending.data));
                setPending(null);
                setNotice('Backup restored successfully.');
                if (!pending.data.vehicle) router.replace('/');
              },
              { confirm: true },
            ),
        },
      ],
    );
  const clear = () =>
    Alert.alert(
      'Delete all personal data?',
      'This permanently removes your car, battery reading and charging history from this device. Export a backup first if you need it.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete all data',
          style: 'destructive',
          onPress: () =>
            void action.run(
              async () => {
                await mutate((r) => r.replace(emptyData()));
                router.replace('/');
              },
              { confirm: true },
            ),
        },
      ],
    );
  return (
    <Screen
      title="Your preferences"
      subtitle="Simple by design. Yours by default."
    >
      <Card>
        <Text style={styles.heading}>
          {vehicle?.make} {vehicle?.model}
        </Text>
        <Text style={styles.muted}>
          {vehicle?.capacityKwh} kWh usable · {vehicle?.consumption} kWh/100 km
        </Text>
        <Button
          title="Edit car profile"
          secondary
          onPress={() => router.push('/profile')}
        />
      </Card>
      <Card>
        <Text style={styles.heading}>Backup & restore</Text>
        <Text style={styles.muted}>
          {demo
            ? 'Backups are available in personal mode only.'
            : 'Save a JSON copy to Files or share it. Restore replaces your personal data after confirmation.'}
        </Text>
        <Button
          title="Export JSON"
          secondary
          disabled={demo || action.busy}
          onPress={() =>
            void action.run(async () =>
              exportBackup(await query((r) => r.read())),
            )
          }
        />
        <Button
          title="Import from Files"
          secondary
          disabled={demo || action.busy}
          onPress={() =>
            void action.run(async () => {
              setPending(null);
              setNotice('');
              setPending(await pickBackup());
            })
          }
        />
      </Card>
      {pending && !demo && (
        <Appear>
          <Card>
            <Text style={styles.heading}>Review backup</Text>
            <Text style={styles.text}>
              {pending.data.vehicle
                ? `${pending.data.vehicle.make} ${pending.data.vehicle.model}`
                : 'No car profile'}{' '}
              · {pending.data.sessions.length} charging sessions
            </Text>
            <Text style={styles.muted}>
              Exported {dateTime(pending.exportedAt)} · Battery{' '}
              {pending.data.battery?.percentage ?? 'not set'}
            </Text>
            <Button
              title="Restore this backup"
              disabled={action.busy}
              onPress={restore}
            />
            <Button
              title="Cancel import"
              secondary
              onPress={() => setPending(null)}
            />
          </Card>
        </Appear>
      )}
      <Card>
        <Text style={styles.heading}>
          {demo ? 'You’re exploring the demo' : 'Take a look around'}
        </Text>
        <Text style={styles.muted}>
          Demo changes are temporary. A fresh sample is created each time you
          enter. Your personal data stays separate.
        </Text>
        <Button
          title={demo ? 'Exit demo' : 'Explore demo'}
          disabled={action.busy}
          onPress={() =>
            void action.run(async () => {
              setPending(null);
              setNotice('');
              if (demo) await exitDemo();
              else await enterDemo();
              router.replace('/');
            })
          }
        />
        {__DEV__ && !demo && (
          // Development builds only: checks list scrolling on a real phone
          // without touching personal data.
          <Button
            title="Demo with 10,000 sessions (dev)"
            secondary
            disabled={action.busy}
            onPress={() =>
              void action.run(async () => {
                setPending(null);
                setNotice('');
                await enterDemo(stressData(10_000));
                router.replace('/');
              })
            }
          />
        )}
      </Card>
      <Text style={styles.muted}>
        RON · km · kWh · Dark appearance{'\n'}EV Companion 1.0 · Manual, offline
        tracking
      </Text>
      {!demo && (
        <Button
          title="Delete all personal data"
          secondary
          disabled={action.busy}
          onPress={clear}
        />
      )}
      <ErrorText message={action.error} />
      {notice ? (
        <Text accessibilityLiveRegion="polite" style={styles.text}>
          {notice}
        </Text>
      ) : null}
    </Screen>
  );
}

import { useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../state/AppContext';
import { energy, money, monthKey } from '../../domain/calculations';
import { Button, Card, Screen } from '../../ui/components';
import { MonthFilter } from '../../ui/MonthFilter';
import { styles } from '../../ui/theme';
export function ChargingScreen() {
  const { data } = useApp();
  const [month, setMonth] = useState(monthKey(new Date()));
  const sessions = data.sessions
    .filter((s) => !month || monthKey(new Date(s.date)) === month)
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  return (
    <Screen title="Charging journal" subtitle="Every top-up, in one place.">
      <Button
        title="+ Add charging session"
        onPress={() => router.push('/session')}
      />
      <MonthFilter
        sessions={data.sessions}
        value={month}
        onChange={setMonth}
        all
      />
      {!sessions.length && (
        <Card>
          <Text style={styles.heading}>A fresh start</Text>
          <Text style={styles.muted}>
            No charging sessions in this period. Your first charge will appear
            here.
          </Text>
        </Card>
      )}
      {sessions.map((s) => (
        <Card key={s.id}>
          <Text style={styles.eyebrow}>{s.locationType.toUpperCase()}</Text>
          <Text style={styles.heading}>
            {s.locationName || `${s.locationType} charging`}
          </Text>
          <Text style={styles.muted}>
            {new Date(s.date).toLocaleString('en-GB')}
          </Text>
          <Text style={styles.text}>
            {energy(s.energyWh)} · {money(s.costBani)}
          </Text>
          <Button
            title="View session"
            secondary
            onPress={() =>
              router.push({ pathname: '/session', params: { id: s.id } })
            }
          />
        </Card>
      ))}
    </Screen>
  );
}

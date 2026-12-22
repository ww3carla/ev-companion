import { router } from 'expo-router';
import { Text, View } from 'react-native';
import { useApp } from '../../state/AppContext';
import {
  energy,
  money,
  monthKey,
  rangeKm,
  toSummary,
} from '../../domain/calculations';
import { useRepositoryQuery } from '../../state/queries';
import { Button, Card, Screen } from '../../ui/components';
import { colors, styles } from '../../ui/theme';
export function HomeScreen() {
  const { vehicle: v, battery } = useApp();
  const { data } = useRepositoryQuery(
    async (r) => ({
      totals: await r.summarize(monthKey(new Date())),
      last: await r.latestSession(),
    }),
    [],
  );
  if (!v) return null;
  const totals = data?.totals ?? toSummary(0, 0, 0);
  const last = data?.last;
  return (
    <Screen
      title={v.name || `${v.make} ${v.model}`}
      subtitle={`${v.make} ${v.model} · ${v.capacityKwh} kWh`}
    >
      <Card>
        <Text style={styles.eyebrow}>READY FOR THE EVERYDAY</Text>
        <Text style={[styles.metric, { fontSize: 64, color: colors.accent }]}>
          {battery ? `${battery.percentage}%` : '—'}
        </Text>
        <View
          style={{ height: 8, backgroundColor: colors.border, borderRadius: 8 }}
        >
          <View
            style={{
              height: 8,
              borderRadius: 8,
              width: `${battery?.percentage ?? 0}%`,
              backgroundColor: colors.accent,
            }}
          />
        </View>
        <Text style={styles.heading}>
          {battery
            ? `≈ ${Math.round(rangeKm(v.capacityKwh, battery.percentage, v.consumption))} km estimated range`
            : 'Add your current battery level'}
        </Text>
        <Text style={styles.muted}>
          {battery
            ? `Manually updated ${new Date(battery.updatedAt).toLocaleString('en-GB')}`
            : 'One quick update to see your estimated range.'}
        </Text>
        <Button
          title="Update battery"
          secondary
          onPress={() => router.push('/battery')}
        />
      </Card>
      <Text style={styles.heading}>This month</Text>
      <View style={styles.row}>
        <View style={{ flex: 1, minWidth: 140 }}>
          <Card>
            <Text style={styles.muted}>Charging cost</Text>
            <Text style={styles.metric}>{money(totals.costBani)}</Text>
          </Card>
        </View>
        <View style={{ flex: 1, minWidth: 140 }}>
          <Card>
            <Text style={styles.muted}>Energy added</Text>
            <Text style={styles.metric}>{energy(totals.energyWh)}</Text>
          </Card>
        </View>
      </View>
      <Card>
        <Text style={styles.heading}>Your next charge, estimated.</Text>
        <Text style={styles.muted}>
          Choose a target. Get a clear idea of the energy and cost.
        </Text>
        <Button
          title="Open calculator →"
          onPress={() => router.push('/calculator')}
        />
        <Button
          title="Find the cheapest time →"
          secondary
          onPress={() => router.push('/planner')}
        />
      </Card>
      <Text style={styles.heading}>Last charge</Text>
      {last ? (
        <Card>
          <Text style={styles.text}>
            {last.locationName || last.locationType}
          </Text>
          <Text style={styles.muted}>
            {new Date(last.date).toLocaleString('en-GB')}
          </Text>
          <Text style={styles.heading}>
            {energy(last.energyWh)} · {money(last.costBani)}
          </Text>
          <Button
            secondary
            title="View session"
            onPress={() =>
              router.push({ pathname: '/session', params: { id: last.id } })
            }
          />
        </Card>
      ) : data ? (
        <Text style={styles.muted}>
          No charges yet. Add your first session in Charging.
        </Text>
      ) : null}
    </Screen>
  );
}

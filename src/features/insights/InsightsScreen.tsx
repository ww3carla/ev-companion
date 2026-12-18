import { useMemo, useState } from 'react';
import { Text, View } from 'react-native';
import { useRepositoryQuery } from '../../state/queries';
import {
  energy,
  money,
  monthKey,
  monthLabel,
  recentMonths,
  toSummary,
} from '../../domain/calculations';
import { Card, Screen } from '../../ui/components';
import { MonthFilter } from '../../ui/MonthFilter';
import { colors, styles } from '../../ui/theme';
export function InsightsScreen() {
  const [month, setMonth] = useState(monthKey(new Date()));
  const months = useMemo(() => recentMonths(6), []);
  const { data } = useRepositoryQuery(
    async (r) => ({
      totals: await r.summarize(month),
      chart: await r.summarizeMonths(months),
    }),
    [month, months],
  );
  const totals = data?.totals ?? toSummary(0, 0, 0);
  const chart = data?.chart ?? [];
  const max = Math.max(1, ...chart.map((m) => m.costBani));
  return (
    <Screen
      title="A clearer picture"
      subtitle="Small habits. Measurable costs."
    >
      <MonthFilter value={month} onChange={setMonth} />
      {data && !totals.count && (
        <Text style={styles.muted}>
          No sessions for this month. Add a charge to start seeing your
          patterns.
        </Text>
      )}
      <View style={styles.row}>
        {[
          ['Total spent', money(totals.costBani)],
          ['Energy charged', energy(totals.energyWh)],
          ['Sessions', String(totals.count)],
          [
            'Weighted price',
            totals.average === null
              ? '—'
              : `${totals.average.toFixed(2)} RON/kWh`,
          ],
        ].map(([label, value]) => (
          <View key={label} style={{ flexGrow: 1, flexBasis: '45%' }}>
            <Card>
              <Text style={styles.muted}>{label}</Text>
              <Text style={styles.metric}>{value}</Text>
            </Card>
          </View>
        ))}
      </View>
      <Card>
        <Text style={styles.heading}>The last six months</Text>
        <Text style={styles.muted}>Charging spend · RON</Text>
        {chart.map((m) => (
          <View
            key={m.month}
            accessible
            accessibilityLabel={`${monthLabel(m.month)}: ${money(m.costBani)}`}
            style={{ gap: 8 }}
          >
            <View style={[styles.row, { justifyContent: 'space-between' }]}>
              <Text style={styles.muted}>{monthLabel(m.month)}</Text>
              <Text style={styles.text}>{money(m.costBani)}</Text>
            </View>
            <View
              style={{
                height: 10,
                backgroundColor: colors.border,
                borderRadius: 6,
              }}
            >
              <View
                style={{
                  height: 10,
                  width: `${(m.costBani / max) * 100}%`,
                  backgroundColor: colors.accent,
                  borderRadius: 6,
                }}
              />
            </View>
          </View>
        ))}
      </Card>
      <Text style={styles.muted}>
        Average price is total cost divided by total energy, including free
        sessions. All months follow your phone’s local time.
      </Text>
    </Screen>
  );
}

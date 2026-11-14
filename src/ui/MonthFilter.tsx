import { ScrollView } from 'react-native';
import { monthKey, monthLabel, sixMonths } from '../domain/calculations';
import { ChargingSession } from '../domain/models';
import { Button } from './components';
export function MonthFilter({
  sessions,
  value,
  onChange,
  all = false,
}: {
  sessions: ChargingSession[];
  value: string;
  onChange(value: string): void;
  all?: boolean;
}) {
  const months = [
    ...new Set([
      ...sixMonths([]).map((m) => m.month),
      ...sessions.map((s) => monthKey(new Date(s.date))),
    ]),
  ]
    .sort()
    .reverse();
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={{ gap: 8 }}
    >
      {all && (
        <Button
          title="All time"
          secondary={value !== ''}
          onPress={() => onChange('')}
        />
      )}
      {months.map((m) => (
        <Button
          key={m}
          title={monthLabel(m)}
          secondary={value !== m}
          onPress={() => onChange(m)}
        />
      ))}
    </ScrollView>
  );
}

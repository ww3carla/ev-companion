import { ScrollView } from 'react-native';
import { monthLabel, recentMonths } from '../domain/calculations';
import { useRepositoryQuery } from '../state/queries';
import { Button } from './components';
import { haptics } from './haptics';
export function MonthFilter({
  value,
  onChange,
  all = false,
}: {
  value: string;
  onChange(value: string): void;
  all?: boolean;
}) {
  const { data: withSessions = [] } = useRepositoryQuery(
    (r) => r.sessionMonths(),
    [],
  );
  const months = [...new Set([...recentMonths(), ...withSessions])]
    .sort()
    .reverse();
  const select = (month: string) => {
    haptics.selection();
    onChange(month);
  };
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
          onPress={() => select('')}
        />
      )}
      {months.map((m) => (
        <Button
          key={m}
          title={monthLabel(m)}
          secondary={value !== m}
          onPress={() => select(m)}
        />
      ))}
    </ScrollView>
  );
}

import { memo, useCallback, useState } from 'react';
import { ActivityIndicator, ListRenderItem, Text } from 'react-native';
import { router } from 'expo-router';
import { energy, money, monthKey } from '../../domain/calculations';
import { ChargingSession } from '../../domain/models';
import { useSessionPages } from '../../state/queries';
import { Button, Card, ErrorText, ListScreen } from '../../ui/components';
import { MonthFilter } from '../../ui/MonthFilter';
import { colors, styles } from '../../ui/theme';

// Memoized so loading another page does not re-render rows already shown.
const SessionRow = memo(function SessionRow({
  session: s,
}: {
  session: ChargingSession;
}) {
  return (
    <Card>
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
  );
});

export function ChargingScreen() {
  const [month, setMonth] = useState(monthKey(new Date()));
  const { sessions, loading, error, loadMore } = useSessionPages(
    month || undefined,
  );
  const renderItem = useCallback<ListRenderItem<ChargingSession>>(
    ({ item }) => <SessionRow session={item} />,
    [],
  );
  return (
    <ListScreen
      title="Charging journal"
      subtitle="Every top-up, in one place."
      header={
        <>
          <Button
            title="+ Add charging session"
            onPress={() => router.push('/session')}
          />
          <MonthFilter value={month} onChange={setMonth} all />
          <ErrorText message={error} />
        </>
      }
      data={sessions}
      keyExtractor={(s) => s.id}
      renderItem={renderItem}
      onEndReached={loadMore}
      onEndReachedThreshold={0.5}
      initialNumToRender={8}
      windowSize={7}
      ListEmptyComponent={
        loading ? undefined : (
          <Card>
            <Text style={styles.heading}>A fresh start</Text>
            <Text style={styles.muted}>
              No charging sessions in this period. Your first charge will appear
              here.
            </Text>
          </Card>
        )
      }
      ListFooterComponent={
        loading ? <ActivityIndicator color={colors.accent} /> : undefined
      }
    />
  );
}

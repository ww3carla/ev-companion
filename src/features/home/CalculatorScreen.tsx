import { useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../state/AppContext';
import { calculatorSchema, decimal } from '../../domain/models';
import { estimateCharge } from '../../domain/calculations';
import { Button, Card, ErrorText, Field, Screen } from '../../ui/components';
import { styles } from '../../ui/theme';
export function CalculatorScreen() {
  const { data } = useApp();
  const [current, setCurrent] = useState(
    data.battery?.percentage.toString() ?? '',
  );
  const [target, setTarget] = useState('80');
  const [tariff, setTariff] = useState('1,30');
  const valid = calculatorSchema.safeParse({
    current: decimal(current),
    target: decimal(target),
    tariff: decimal(tariff),
  });
  const result =
    valid.success && data.vehicle
      ? estimateCharge(
          data.vehicle.capacityKwh,
          valid.data.current,
          valid.data.target,
          valid.data.tariff,
        )
      : null;
  return (
    <Screen
      title="Plan your next charge"
      subtitle={`${data.vehicle?.capacityKwh ?? '—'} kWh usable battery`}
    >
      <Field
        label="Current battery (%)"
        value={current}
        onChangeText={setCurrent}
        keyboardType="decimal-pad"
      />
      <Field
        label="Target battery (%)"
        value={target}
        onChangeText={setTarget}
        keyboardType="decimal-pad"
      />
      <Field
        label="Tariff (RON/kWh)"
        value={tariff}
        onChangeText={setTariff}
        keyboardType="decimal-pad"
      />
      {result ? (
        <Card>
          <Text style={styles.eyebrow}>YOUR ESTIMATE</Text>
          <Text style={styles.metric}>{result.cost.toFixed(2)} RON</Text>
          <Text style={styles.heading}>
            {result.kwh.toFixed(2)} kWh added to battery
          </Text>
          <Text style={styles.muted}>
            Excludes charging losses. Actual energy billed and cost may be
            higher.
          </Text>
        </Card>
      ) : (
        <ErrorText message="Enter valid percentages (0–100) and a non-negative tariff. Target must be at least the current battery." />
      )}
      <Button title="Back to Home" secondary onPress={() => router.back()} />
    </Screen>
  );
}

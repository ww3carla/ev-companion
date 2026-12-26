import { useState } from 'react';
import { router } from 'expo-router';
import { batterySchema, decimal } from '../../domain/models';
import { useApp } from '../../state/AppContext';
import {
  Button,
  ErrorText,
  Field,
  Screen,
  useAction,
} from '../../ui/components';
export function BatteryScreen() {
  const { battery, mutate } = useApp();
  const [percent, setPercent] = useState(battery?.percentage.toString() ?? '');
  const action = useAction();
  return (
    <Screen
      title="Update battery"
      subtitle="A manual snapshot. Historical charging sessions never change this value."
    >
      <Field
        label="Current battery (%)"
        value={percent}
        onChangeText={setPercent}
        keyboardType="decimal-pad"
      />
      <ErrorText message={action.error} />
      <Button
        title="Save battery"
        disabled={action.busy}
        onPress={() =>
          void action.run(
            async () => {
              const reading = batterySchema.parse({
                percentage: decimal(percent),
                updatedAt: new Date().toISOString(),
              });
              await mutate((r) => r.saveBattery(reading));
              router.back();
            },
            { confirm: true },
          )
        }
      />
      <Button title="Cancel" secondary onPress={() => router.back()} />
    </Screen>
  );
}

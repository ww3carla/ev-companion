import { useState } from 'react';
import { router } from 'expo-router';
import { useApp } from '../../state/AppContext';
import { batterySchema, decimal, vehicleSchema } from '../../domain/models';
import {
  Button,
  ErrorText,
  Field,
  Screen,
  useAction,
} from '../../ui/components';
export function ProfileScreen() {
  const { vehicle, mutate } = useApp();
  const [make, setMake] = useState(vehicle?.make ?? '');
  const [model, setModel] = useState(vehicle?.model ?? '');
  const [name, setName] = useState(vehicle?.name ?? '');
  const [capacity, setCapacity] = useState(
    vehicle?.capacityKwh.toString() ?? '',
  );
  const [consumption, setConsumption] = useState(
    vehicle?.consumption.toString() ?? '',
  );
  const [battery, setBattery] = useState('');
  const action = useAction();
  const save = () =>
    action.run(
      async () => {
        const profile = vehicleSchema.parse({
          make,
          model,
          name: name || undefined,
          capacityKwh: decimal(capacity),
          consumption: decimal(consumption),
        });
        const reading =
          !vehicle && battery.trim()
            ? batterySchema.parse({
                percentage: decimal(battery),
                updatedAt: new Date().toISOString(),
              })
            : null;
        await mutate(async (repo) => {
          if (!vehicle)
            await repo.replace({
              vehicle: profile,
              battery: reading,
              preferences: null,
              sessions: [],
            });
          else await repo.saveVehicle(profile);
        });
        router.replace('/(tabs)');
      },
      { confirm: true },
    );
  return (
    <Screen
      title={vehicle ? 'Your car' : 'Make it yours'}
      subtitle="Use the usable battery capacity from your vehicle specifications."
    >
      <Field
        testID="profile-make"
        label="Make"
        value={make}
        onChangeText={setMake}
      />
      <Field
        testID="profile-model"
        label="Model"
        value={model}
        onChangeText={setModel}
      />
      <Field label="Nickname (optional)" value={name} onChangeText={setName} />
      <Field
        label="Usable battery capacity (kWh)"
        testID="profile-capacity"
        value={capacity}
        onChangeText={setCapacity}
        keyboardType="decimal-pad"
      />
      <Field
        label="Estimated consumption (kWh/100 km)"
        testID="profile-consumption"
        value={consumption}
        onChangeText={setConsumption}
        keyboardType="decimal-pad"
      />
      {!vehicle && (
        <Field
          label="Current battery % (optional)"
          value={battery}
          onChangeText={setBattery}
          keyboardType="decimal-pad"
        />
      )}
      <ErrorText message={action.error} />
      <Button
        title={action.busy ? 'Saving…' : 'Save car'}
        disabled={action.busy}
        onPress={() => void save()}
      />
      <Button title="Cancel" secondary onPress={() => router.back()} />
    </Screen>
  );
}

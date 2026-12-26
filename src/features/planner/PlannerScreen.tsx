import { useState } from 'react';
import { Text } from 'react-native';
import { router } from 'expo-router';
import { useApp } from '../../state/AppContext';
import { ChargingPreferences, decimal } from '../../domain/models';
import { energy, money } from '../../domain/calculations';
import {
  CHARGING_EFFICIENCY,
  formatTime,
  nextOccurrence,
  parsePreferencesForm,
  parseTime,
  planCharge,
  plannerInputSchema,
  priceText,
} from '../../domain/planner';
import {
  Button,
  Card,
  ErrorText,
  Field,
  Screen,
  errorMessage,
  useAction,
} from '../../ui/components';
import { TimeField } from '../../ui/DateTimeField';
import { Appear } from '../../ui/motion';
import { styles } from '../../ui/theme';
import { scheduleChargeReminder } from './reminder';

const tariffForm = (p: ChargingPreferences | null) => ({
  chargerKw: String(p?.chargerKw ?? 7.4),
  standardPrice: p ? priceText(p.standardBaniPerMwh) : '',
  offPeakStart: formatTime(p?.offPeak?.start ?? 22 * 60),
  offPeakEnd: formatTime(p?.offPeak?.end ?? 7 * 60),
  offPeakPrice: p?.offPeak ? priceText(p.offPeak.baniPerMwh) : '',
});
const clock = (date: Date, now: Date) => {
  const time = date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
  });
  const days = Math.round(
    (new Date(date).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) /
      86_400_000,
  );
  return days === 0 ? `today ${time}` : days === 1 ? `tomorrow ${time}` : time;
};
const duration = (ms: number) => {
  const minutes = Math.round(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  return hours ? `${hours} h ${minutes % 60} min` : `${minutes} min`;
};

export function PlannerScreen() {
  const { vehicle, battery, preferences, demo, mutate } = useApp();
  const [current, setCurrent] = useState(battery?.percentage.toString() ?? '');
  const [target, setTarget] = useState('80');
  const [readyBy, setReadyBy] = useState('07:30');
  const [tariff, setTariff] = useState(() => tariffForm(preferences));
  const field = (key: keyof typeof tariff) => (value: string) =>
    setTariff((t) => ({ ...t, [key]: value }));
  const save = useAction();
  const remind = useAction();
  const [notice, setNotice] = useState('');
  const [savedNotice, setSavedNotice] = useState('');

  // Recalculated on every keystroke; invalid input shows why instead.
  const now = new Date();
  let plan: ReturnType<typeof planCharge> | null = null;
  let problem: string | null = null;
  try {
    const prefs = parsePreferencesForm(tariff);
    const input = plannerInputSchema.parse({
      current: decimal(current),
      target: decimal(target),
      departure: parseTime(readyBy),
    });
    if (!vehicle) throw new Error('Set up your car first.');
    plan = planCharge({
      now,
      departure: nextOccurrence(input.departure, now),
      batteryEnergyWh:
        (vehicle.capacityKwh * 1000 * (input.target - input.current)) / 100,
      prefs,
    });
  } catch (e) {
    problem = errorMessage(e);
  }
  const start = plan?.start;
  const startsLater = start && start.getTime() - now.getTime() > 60_000;

  return (
    <Screen
      title="Charge for less"
      subtitle="Find the cheapest time to charge before you leave."
    >
      <Field
        label="Current battery (%)"
        value={current}
        onChangeText={setCurrent}
        keyboardType="decimal-pad"
      />
      <Field
        label="Target battery (%)"
        testID="planner-target"
        value={target}
        onChangeText={setTarget}
        keyboardType="decimal-pad"
      />
      <TimeField
        label="Ready by"
        testID="planner-ready-by"
        value={readyBy}
        onChange={setReadyBy}
      />

      {plan ? (
        <Appear>
          <Card>
            <Text style={styles.eyebrow}>
              {plan.fits ? 'YOUR PLAN' : 'NOT ENOUGH TIME'}
            </Text>
            <Text style={styles.metric}>
              {plan.fits
                ? `Start ${clock(plan.start, now)}`
                : `Needs ${duration(plan.durationMs)}`}
            </Text>
            <Text style={styles.heading}>
              {plan.fits
                ? `Ready ${clock(plan.end, now)} · ${money(plan.costBani)}`
                : `Starting now, it finishes ${clock(plan.end, now)} and costs ${money(plan.costBani)}.`}
            </Text>
            <Text style={styles.text}>
              {energy(plan.gridEnergyWh)} from the charger ·{' '}
              {duration(plan.durationMs)}
            </Text>
            {plan.fits && plan.nowCostBani > plan.costBani && (
              <Text style={styles.text}>
                Starting now would cost {money(plan.nowCostBani)}. You save{' '}
                {money(plan.nowCostBani - plan.costBani)}.
              </Text>
            )}
            <Text style={styles.muted}>
              Assumes constant power and{' '}
              {Math.round((1 - CHARGING_EFFICIENCY) * 100)}% charging losses.
              Your car or charger may slow down near full.
            </Text>
            {plan.fits && start && startsLater && (
              <Button
                title={`Remind me at ${start.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`}
                disabled={remind.busy}
                onPress={() =>
                  void remind.run(
                    async () => {
                      setNotice('');
                      await scheduleChargeReminder(
                        start,
                        `Plug in now to reach ${target}% by ${readyBy}.`,
                      );
                      setNotice('Reminder set.');
                    },
                    { confirm: true },
                  )
                }
              />
            )}
            <ErrorText message={remind.error} />
            {notice ? (
              <Text accessibilityLiveRegion="polite" style={styles.text}>
                {notice}
              </Text>
            ) : null}
          </Card>
        </Appear>
      ) : tariff.standardPrice.trim() ? (
        <ErrorText message={problem} />
      ) : (
        <Card>
          <Text style={styles.heading}>Add your electricity price</Text>
          <Text style={styles.muted}>
            Enter the standard price from your bill below. Your cheapest
            charging time will appear here.
          </Text>
        </Card>
      )}

      <Card>
        <Text style={styles.heading}>Your tariff</Text>
        <Text style={styles.muted}>
          Prices per kWh, including VAT. Leave the off-peak price empty if you
          have a single rate.
        </Text>
        <Field
          label="Charger power (kW)"
          value={tariff.chargerKw}
          onChangeText={field('chargerKw')}
          keyboardType="decimal-pad"
        />
        <Field
          label="Standard price (RON/kWh)"
          value={tariff.standardPrice}
          onChangeText={field('standardPrice')}
          keyboardType="decimal-pad"
        />
        <Field
          label="Off-peak price (RON/kWh, optional)"
          value={tariff.offPeakPrice}
          onChangeText={field('offPeakPrice')}
          keyboardType="decimal-pad"
        />
        <TimeField
          label="Off-peak from"
          testID="planner-off-peak-start"
          value={tariff.offPeakStart}
          onChange={field('offPeakStart')}
        />
        <TimeField
          label="Off-peak until"
          testID="planner-off-peak-end"
          value={tariff.offPeakEnd}
          onChange={field('offPeakEnd')}
        />
        <Button
          title={save.busy ? 'Saving…' : 'Save tariff'}
          secondary
          disabled={save.busy}
          onPress={() =>
            void save.run(
              async () => {
                setSavedNotice('');
                const prefs = parsePreferencesForm(tariff);
                await mutate((r) => r.savePreferences(prefs));
                setSavedNotice(
                  demo ? 'Saved in the demo only.' : 'Tariff saved.',
                );
              },
              { confirm: true },
            )
          }
        />
        <ErrorText message={save.error} />
        {savedNotice ? (
          <Text accessibilityLiveRegion="polite" style={styles.text}>
            {savedNotice}
          </Text>
        ) : null}
      </Card>
      <Button title="Back to Home" secondary onPress={() => router.back()} />
    </Screen>
  );
}

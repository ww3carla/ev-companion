import { ZodError } from 'zod';
import { batterySchema } from '../domain/models';
import { parsePreferencesForm, plannerInputSchema } from '../domain/planner';
import { parseSessionForm } from '../domain/sessionForm';
import { validationMessage } from '../domain/validation';

const messageOf = (action: () => unknown) => {
  try {
    action();
  } catch (e) {
    if (e instanceof ZodError) return validationMessage(e);
    throw e;
  }
  return null;
};
const session = {
  id: 'a',
  date: '2026-01-02 08:00',
  locationType: 'Home',
  locationName: '',
  kwh: '10',
  cost: '5',
  before: '',
  after: '',
};
const tariff = {
  chargerKw: '7.4',
  standardPrice: '1.30',
  offPeakStart: '22:00',
  offPeakEnd: '07:00',
  offPeakPrice: '',
};

test.each([
  [{ kwh: '' }, 'Energy added: enter a number.'],
  [{ kwh: '0' }, 'Energy added must be greater than 0.'],
  [{ cost: 'abc' }, 'Total cost: enter a number.'],
  [{ before: '120' }, 'Battery before cannot be more than 100%.'],
  [
    { before: '80', after: '20' },
    'Final battery must be higher than starting battery',
  ],
])('a charge with %j explains the problem', (change, message) => {
  expect(messageOf(() => parseSessionForm({ ...session, ...change }))).toBe(
    message,
  );
});

test.each([
  [{ standardPrice: '' }, 'Standard price: enter a number.'],
  [{ offPeakPrice: 'x' }, 'Off-peak price: enter a number.'],
  [{ chargerKw: '900' }, 'Charger power is too large.'],
])('a tariff with %j explains the problem', (change, message) => {
  expect(messageOf(() => parsePreferencesForm({ ...tariff, ...change }))).toBe(
    message,
  );
});

test('battery and target messages use the form labels', () => {
  expect(
    messageOf(() =>
      batterySchema.parse({
        percentage: -1,
        updatedAt: '2026-01-02T08:00:00Z',
      }),
    ),
  ).toBe('Current battery cannot be negative.');
  expect(
    messageOf(() =>
      plannerInputSchema.parse({ current: NaN, target: NaN, departure: 0 }),
    ),
  ).toBe('Current battery: enter a number.\nTarget battery: enter a number.');
});

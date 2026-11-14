import { decimal, decimalUnits, sessionSchema } from './models';
export function localDateInput(date: Date) {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}
export function parseLocalDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value))
    throw new Error('Use date and time format YYYY-MM-DD HH:mm');
  const date = new Date(value.replace(' ', 'T') + ':00');
  if (!Number.isFinite(date.getTime()) || localDateInput(date) !== value)
    throw new Error('Enter a valid calendar date and time');
  return date.toISOString();
}
export function parseSessionForm(form: {
  id: string;
  date: string;
  locationType: string;
  locationName: string;
  kwh: string;
  cost: string;
  before: string;
  after: string;
}) {
  return sessionSchema.parse({
    id: form.id,
    date: parseLocalDate(form.date),
    locationType: form.locationType,
    locationName: form.locationName || undefined,
    energyWh: decimalUnits(form.kwh, 3),
    costBani: decimalUnits(form.cost, 2),
    before: form.before.trim() ? decimal(form.before) : undefined,
    after: form.after.trim() ? decimal(form.after) : undefined,
  });
}

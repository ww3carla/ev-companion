import { ZodError } from 'zod';

type Issue = ZodError['issues'][number];

// Schema fields use storage units and names; people see the form labels.
const labels: Record<string, string> = {
  make: 'Make',
  model: 'Model',
  name: 'Nickname',
  capacityKwh: 'Usable battery capacity',
  consumption: 'Estimated consumption',
  percentage: 'Current battery',
  current: 'Current battery',
  target: 'Target battery',
  locationName: 'Location name',
  energyWh: 'Energy added',
  costBani: 'Total cost',
  before: 'Battery before',
  after: 'Battery after',
  chargerKw: 'Charger power',
  standardBaniPerMwh: 'Standard price',
  baniPerMwh: 'Off-peak price',
};

function describe(issue: Issue) {
  // Rules written by hand in the schemas are already full sentences.
  if (issue.code === 'custom') return issue.message;
  const label = labels[String(issue.path.at(-1))];
  if (!label) return 'Check the values and try again.';
  if (issue.code === 'too_small') {
    if (issue.origin === 'string') return `${label} is required.`;
    return issue.inclusive
      ? `${label} cannot be negative.`
      : `${label} must be greater than 0.`;
  }
  if (issue.code === 'too_big') {
    if (issue.origin === 'string') return `${label} is too long.`;
    // Other limits are in storage units, so the number would be confusing.
    return issue.maximum === 100
      ? `${label} cannot be more than 100%.`
      : `${label} is too large.`;
  }
  return `${label}: enter a number.`;
}

/** What to fix, one line per problem, in the words of the form. */
export const validationMessage = (error: ZodError) =>
  [...new Set(error.issues.map(describe))].join('\n');

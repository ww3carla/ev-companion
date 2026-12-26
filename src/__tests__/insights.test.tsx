import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { router } from 'expo-router';
import { InsightsScreen } from '../features/insights/InsightsScreen';
import { toSummary } from '../domain/calculations';
import { demoData } from '../data/repository';
import { useApp } from '../state/AppContext';

jest.mock('../state/AppContext', () => ({ useApp: jest.fn() }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

const show = (costBani: number, energyWh: number, count: number) => {
  const summary = toSummary(count, costBani, energyWh);
  const repository = {
    summarize: async () => summary,
    summarizeMonths: async (months: string[]) =>
      months.map((month) => ({ month, ...summary })),
    sessionMonths: async () => [],
  };
  (useApp as jest.Mock).mockReturnValue({
    demo: false,
    revision: 0,
    query: (fn: (r: unknown) => Promise<unknown>) => fn(repository),
  });
  return render(<InsightsScreen />);
};

test('without any charges, Insights invites you to add one', async () => {
  const ui = await show(0, 0, 0);
  await fireEvent.press(await ui.findByText('Add a charge'));
  expect(router.push).toHaveBeenCalledWith('/session');
  expect(ui.queryByText('Total spent')).toBeNull();
});

test('with charges, Insights shows totals and the average price', async () => {
  const ui = await show(2000, 12500, 1);
  expect(await ui.findByText('1.60 RON')).toBeTruthy();
  expect(ui.queryByText('Add a charge')).toBeNull();
});

test('demo charges are never in the future', () => {
  const now = new Date(2026, 11, 1, 0, 5);
  for (const session of demoData(now).sessions)
    expect(new Date(session.date).getTime()).toBeLessThanOrEqual(+now);
});

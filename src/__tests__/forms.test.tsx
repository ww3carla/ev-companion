import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';
import { ProfileScreen } from '../features/profile/ProfileScreen';
import { SessionScreen } from '../features/charging/SessionScreen';
import { PlannerScreen } from '../features/planner/PlannerScreen';
import { useApp } from '../state/AppContext';
import { demoData } from '../data/repository';

jest.mock('../state/AppContext', () => ({ useApp: jest.fn() }));
jest.mock('../features/planner/reminder', () => ({
  scheduleChargeReminder: jest.fn(),
}));
jest.mock('expo-router', () => ({
  router: { back: jest.fn(), replace: jest.fn() },
  useLocalSearchParams: () => ({}),
}));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));
const mockedApp = useApp as jest.Mock;
beforeEach(() => jest.clearAllMocks());
test('setup rejects missing values then saves a valid comma-decimal profile', async () => {
  const replace = jest.fn().mockResolvedValue(undefined);
  mockedApp.mockReturnValue({
    vehicle: null,
    battery: null,
    demo: false,
    mutate: (fn: (r: unknown) => Promise<void>) => fn({ replace }),
  });
  const ui = render(<ProfileScreen />);
  fireEvent.press(ui.getByText('Save car'));
  await waitFor(() => expect(ui.getByRole('alert')).toBeTruthy());
  expect(replace).not.toHaveBeenCalled();
  fireEvent.changeText(ui.getByLabelText('Make'), 'Kia');
  fireEvent.changeText(ui.getByLabelText('Model'), 'EV6');
  fireEvent.changeText(
    ui.getByLabelText('Usable battery capacity (kWh)'),
    '77,4',
  );
  fireEvent.changeText(
    ui.getByLabelText('Estimated consumption (kWh/100 km)'),
    '17',
  );
  fireEvent.press(ui.getByText('Save car'));
  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith(
      expect.objectContaining({
        vehicle: expect.objectContaining({ capacityKwh: 77.4 }),
        battery: null,
      }),
    ),
  );
});
test('failed session save retains input and can be retried, including free charging', async () => {
  const saveSession = jest
    .fn()
    .mockRejectedValueOnce(new Error('Storage unavailable'))
    .mockResolvedValueOnce(undefined);
  mockedApp.mockReturnValue({
    ...demoData(),
    demo: false,
    revision: 0,
    query: (fn: (r: unknown) => Promise<unknown>) => fn({}),
    mutate: (fn: (r: unknown) => Promise<void>) => fn({ saveSession }),
  });
  const ui = render(<SessionScreen />);
  fireEvent.changeText(await ui.findByLabelText('Energy added (kWh)'), '12,5');
  fireEvent.changeText(ui.getByLabelText('Total cost (RON)'), '0');
  fireEvent.press(ui.getByText('Save session'));
  await waitFor(() => expect(ui.getByText('Storage unavailable')).toBeTruthy());
  expect(ui.getByLabelText('Energy added (kWh)').props.value).toBe('12,5');
  fireEvent.press(ui.getByText('Save session'));
  await waitFor(() => expect(saveSession).toHaveBeenCalledTimes(2));
  expect(saveSession).toHaveBeenLastCalledWith(
    expect.objectContaining({ energyWh: 12500, costBani: 0 }),
  );
});
test('planner shows a plan, explains invalid input and saves the tariff', async () => {
  const savePreferences = jest.fn().mockResolvedValue(undefined);
  mockedApp.mockReturnValue({
    ...demoData(),
    demo: false,
    mutate: (fn: (r: unknown) => Promise<void>) => fn({ savePreferences }),
  });
  const ui = render(<PlannerScreen />);
  // Which one depends on the clock: the default departure is 07:30.
  const planTitle = /^(YOUR PLAN|NOT ENOUGH TIME)$/;
  expect(ui.getByText(planTitle)).toBeTruthy();
  fireEvent.changeText(ui.getByLabelText('Target battery (%)'), '10');
  expect(ui.getByRole('alert')).toBeTruthy();
  expect(ui.queryByText(planTitle)).toBeNull();
  fireEvent.changeText(
    ui.getByLabelText('Off-peak price (RON/kWh, optional)'),
    '0,65',
  );
  fireEvent.press(ui.getByText('Save tariff'));
  await waitFor(() =>
    expect(savePreferences).toHaveBeenCalledWith(
      expect.objectContaining({
        offPeak: expect.objectContaining({ baniPerMwh: 65_000 }),
      }),
    ),
  );
});

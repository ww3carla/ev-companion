import React from 'react';
import { render } from '@testing-library/react-native';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { Welcome } from '../features/profile/Welcome';
import { useApp } from '../state/AppContext';
import { demoData } from '../data/repository';

jest.mock('../state/AppContext', () => ({ useApp: jest.fn() }));
jest.mock('../features/settings/backup', () => ({}));
jest.mock('@expo/vector-icons/Ionicons', () => 'Ionicons');
jest.mock('expo-router', () => ({ router: {} }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: jest.requireActual('react-native').View,
}));

// JSX text and quoted attributes print "\n" as typed instead of breaking.
test.each([
  ['Welcome', Welcome],
  ['Settings', SettingsScreen],
])('%s breaks lines instead of showing "\\n"', async (_name, Component) => {
  (useApp as jest.Mock).mockReturnValue({ ...demoData(), demo: false });
  const ui = await render(<Component />);
  expect(ui.queryByText(/\\n/)).toBeNull();
  // The default normalizer turns line breaks into spaces.
  const exact = { normalizer: (text: string) => text };
  expect(ui.getByText(/\n/, exact)).toBeTruthy();
});

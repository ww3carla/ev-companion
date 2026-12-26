import React from 'react';
import { act, render } from '@testing-library/react-native';
import { getAnimatedStyle } from 'react-native-reanimated';
import { Bar } from '../ui/motion';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test('a bar grows to its value and follows later changes', async () => {
  const ui = await render(<Bar percent={40} />);
  const width = () =>
    // The published types describe the web build, which takes no arguments.
    (
      getAnimatedStyle as unknown as (component: unknown) => { width?: unknown }
    )(ui.getByTestId('bar-fill')).width;
  await act(async () => jest.advanceTimersByTime(1000));
  expect(width()).toBe('40%');
  await ui.rerender(<Bar percent={75} />);
  await act(async () => jest.advanceTimersByTime(1000));
  expect(width()).toBe('75%');
});

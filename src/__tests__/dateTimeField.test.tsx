import React from 'react';
import { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { fireEvent, render } from '@testing-library/react-native';
import { Platform } from 'react-native';
import { DateTimeField, TimeField } from '../ui/DateTimeField';

const at = (day: number, hour: number, minute: number) =>
  new Date(2026, 2, day, hour, minute);
const change = (date: Date) => ({ nativeEvent: { timestamp: +date } });
afterEach(() => jest.restoreAllMocks());

test('iOS reports the picked moment and passes the latest allowed date', async () => {
  const onChange = jest.fn();
  const ui = await render(
    <DateTimeField
      label="Date and time"
      value={at(10, 8, 0)}
      maximumDate={at(12, 9, 0)}
      onChange={onChange}
    />,
  );
  const picker = ui.getByLabelText('Date and time');
  expect(picker.props.maximumDate).toBe(+at(12, 9, 0));
  await fireEvent(picker, 'change', change(at(11, 18, 45)));
  expect(onChange).toHaveBeenCalledWith(at(11, 18, 45));
});

test('time fields keep HH:mm text', async () => {
  const onChange = jest.fn();
  const ui = await render(
    <TimeField label="Ready by" value="07:30" onChange={onChange} />,
  );
  const picker = ui.getByLabelText('Ready by');
  const shown = new Date(picker.props.date);
  expect([shown.getHours(), shown.getMinutes()]).toEqual([7, 30]);
  await fireEvent(picker, 'change', change(at(1, 0, 5)));
  expect(onChange).toHaveBeenCalledWith('00:05');
});

test('Android asks for the day, then the time', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const open = jest.spyOn(DateTimePickerAndroid, 'open').mockReturnValue();
  const onChange = jest.fn();
  const ui = await render(
    <DateTimeField
      label="Date and time"
      value={at(10, 8, 0)}
      maximumDate={at(12, 9, 0)}
      onChange={onChange}
    />,
  );
  await fireEvent.press(ui.getByLabelText('Date and time'));
  const day = open.mock.calls[0]![0];
  expect(day).toMatchObject({ mode: 'date', maximumDate: at(12, 9, 0) });
  day.onValueChange?.(
    { nativeEvent: { timestamp: 0, utcOffset: 0 } },
    at(11, 8, 0),
  );
  const time = open.mock.calls[1]![0];
  expect(time).toMatchObject({ mode: 'time', value: at(11, 8, 0) });
  time.onValueChange?.(
    { nativeEvent: { timestamp: 0, utcOffset: 0 } },
    at(11, 18, 45),
  );
  expect(onChange.mock.calls).toEqual([[at(11, 8, 0)], [at(11, 18, 45)]]);
});

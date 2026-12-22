import DateTimePicker, {
  DateTimePickerAndroid,
} from '@react-native-community/datetimepicker';
import { Platform, Pressable, Text, View } from 'react-native';
import { formatTime, parseTime } from '../domain/planner';
import { colors, styles } from './theme';

type Props = {
  label: string;
  value: Date;
  onChange(value: Date): void;
  mode?: 'datetime' | 'time';
  maximumDate?: Date;
  testID?: string;
};

/** iOS shows the picker inline; Android opens the system dialogs. */
export function DateTimeField({ mode = 'datetime', ...props }: Props) {
  return Platform.OS === 'ios' ? (
    <View style={[styles.row, { justifyContent: 'space-between' }]}>
      <Text style={styles.muted}>{props.label}</Text>
      <DateTimePicker
        testID={props.testID}
        accessibilityLabel={props.label}
        value={props.value}
        mode={mode}
        display="compact"
        locale="en-GB"
        themeVariant="dark"
        accentColor={colors.accent}
        maximumDate={props.maximumDate}
        onValueChange={(_, date) => props.onChange(date)}
      />
    </View>
  ) : (
    <AndroidField mode={mode} {...props} />
  );
}

function AndroidField({
  label,
  value,
  onChange,
  mode,
  maximumDate,
  testID,
}: Props) {
  const text = value.toLocaleString('en-GB', {
    ...(mode === 'datetime' && { dateStyle: 'medium' }),
    timeStyle: 'short',
  });
  const openTime = (date: Date) =>
    DateTimePickerAndroid.open({
      mode: 'time',
      value: date,
      is24Hour: true,
      onValueChange: (_, picked) => onChange(picked),
    });
  // Android has no combined dialog: pick the day, then the time. Cancelling
  // the second dialog keeps the new day with the previous time.
  const openDate = () =>
    DateTimePickerAndroid.open({
      mode: 'date',
      value,
      maximumDate,
      onValueChange: (_, picked) => {
        onChange(picked);
        openTime(picked);
      },
    });
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.muted}>{label}</Text>
      <Pressable
        testID={testID}
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text }}
        onPress={() => (mode === 'time' ? openTime(value) : openDate())}
        style={({ pressed }) => [styles.input, { opacity: pressed ? 0.7 : 1 }]}
      >
        <Text style={{ color: colors.text, fontSize: 17 }}>{text}</Text>
      </Pressable>
    </View>
  );
}

/** A time of day kept as HH:mm text, the format the planner forms use. */
export function TimeField({
  value,
  onChange,
  ...props
}: Omit<Props, 'value' | 'onChange' | 'mode' | 'maximumDate'> & {
  value: string;
  onChange(value: string): void;
}) {
  // A fixed winter day: today could be missing an hour (daylight saving).
  const date = new Date(2026, 0, 1, 0, parseTime(value));
  return (
    <DateTimeField
      {...props}
      mode="time"
      value={date}
      onChange={(d) => onChange(formatTime(d.getHours() * 60 + d.getMinutes()))}
    />
  );
}

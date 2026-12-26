import { useEffect } from 'react';
import { View } from 'react-native';
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { colors } from './theme';

// Reanimated follows the system Reduce Motion setting by default: with it on,
// both components below show their final state at once.

/** A horizontal bar that grows to `percent` (0–100) on the UI thread. */
export function Bar({
  percent,
  height = 8,
}: {
  percent: number;
  height?: number;
}) {
  const width = useSharedValue(0);
  useEffect(() => {
    width.set(withTiming(percent, { duration: 600 }));
  }, [percent, width]);
  const fill = useAnimatedStyle(() => ({ width: `${width.get()}%` }));
  return (
    <View
      style={{ height, borderRadius: height, backgroundColor: colors.border }}
    >
      <Animated.View
        testID="bar-fill"
        style={[
          { height, borderRadius: height, backgroundColor: colors.accent },
          fill,
        ]}
      />
    </View>
  );
}

/** Fades its content in once, when it first appears. */
export function Appear({ children }: { children: React.ReactNode }) {
  return (
    <Animated.View entering={FadeInDown.duration(250)}>
      {children}
    </Animated.View>
  );
}

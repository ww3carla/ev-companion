import React, { useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  FlatListProps,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TextInputProps,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ZodError } from 'zod';
import { useApp } from '../state/AppContext';
import { haptics } from './haptics';
import { colors, styles } from './theme';

function ScreenHeader({
  title,
  subtitle,
}: {
  title: string;
  subtitle?: string;
}) {
  const { demo } = useApp();
  return (
    <>
      <View style={styles.row}>
        <Text style={styles.eyebrow}>EV COMPANION</Text>
        {demo && (
          <Text
            accessibilityLabel="Demo mode active"
            style={[
              styles.eyebrow,
              {
                backgroundColor: colors.elevated,
                paddingHorizontal: 8,
                paddingVertical: 4,
                borderRadius: 8,
              },
            ]}
          >
            DEMO
          </Text>
        )}
      </View>
      <View style={{ gap: 6 }}>
        <Text accessibilityRole="header" style={styles.title}>
          {title}
        </Text>
        {subtitle && <Text style={styles.muted}>{subtitle}</Text>}
      </View>
    </>
  );
}
export function Screen({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.content}
        >
          <ScreenHeader title={title} subtitle={subtitle} />
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
/**
 * A screen whose body is a virtualized list: only rows near the viewport are
 * rendered, so long histories stay fast. Never nest it inside `Screen`.
 */
export function ListScreen<T>({
  title,
  subtitle,
  header,
  ...list
}: Omit<FlatListProps<T>, 'ListHeaderComponent' | 'contentContainerStyle'> & {
  title: string;
  subtitle?: string;
  header?: React.ReactNode;
}) {
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={styles.screen}>
      <FlatList
        {...list}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={{ gap: 18 }}>
            <ScreenHeader title={title} subtitle={subtitle} />
            {header}
          </View>
        }
      />
    </SafeAreaView>
  );
}
export function Card({
  children,
  fill = false,
}: {
  children: React.ReactNode;
  /** Grow to the height of the tallest card in the row. */
  fill?: boolean;
}) {
  return <View style={[styles.card, fill && { flexGrow: 1 }]}>{children}</View>;
}
export function Button({
  title,
  onPress,
  secondary = false,
  disabled = false,
}: {
  title: string;
  onPress(): void;
  secondary?: boolean;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        secondary && styles.secondary,
        { opacity: disabled ? 0.45 : pressed ? 0.7 : 1 },
      ]}
    >
      <Text
        style={{
          color: secondary ? colors.text : colors.background,
          fontSize: 16,
          fontWeight: '700',
        }}
      >
        {title}
      </Text>
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 8 }}>
      <Text style={styles.muted}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={colors.muted}
        style={styles.input}
        selectionColor={colors.accent}
        {...props}
      />
    </View>
  );
}
export function ErrorText({ message }: { message: string | null }) {
  return message ? (
    <Text
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={styles.error}
    >
      {message}
    </Text>
  ) : null;
}
export function Loading() {
  return (
    <View style={[styles.screen, { justifyContent: 'center' }]}>
      <ActivityIndicator color={colors.accent} size="large" />
    </View>
  );
}
export const errorMessage = (e: unknown) =>
  e instanceof ZodError
    ? e.issues
        .map((i) => `${i.path.join('.') || 'Data'}: ${i.message}`)
        .join('\n')
    : e instanceof Error
      ? e.message
      : 'Something went wrong. Please retry.';
export function useAction() {
  const pending = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  /** `confirm` vibrates once on success; failures always do. */
  const run = async (
    action: () => Promise<void>,
    { confirm = false }: { confirm?: boolean } = {},
  ) => {
    if (pending.current) return;
    pending.current = true;
    setBusy(true);
    setError(null);
    try {
      await action();
      if (confirm) haptics.success();
    } catch (e) {
      haptics.error();
      setError(errorMessage(e));
    } finally {
      pending.current = false;
      setBusy(false);
    }
  };
  return { busy, error, run };
}

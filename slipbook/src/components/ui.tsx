import { ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { colors, space } from '@/theme';

export function Screen({
  children,
  businessName,
}: {
  children: ReactNode;
  businessName?: string | null;
}) {
  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      {businessName ? (
        <View style={styles.bizBar}>
          <Text style={styles.bizLabel}>SlipBook</Text>
          <Text style={styles.bizName} numberOfLines={1}>
            {businessName}
          </Text>
        </View>
      ) : null}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </SafeAreaView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text style={styles.title}>{children}</Text>;
}

export function Body({ children }: { children: ReactNode }) {
  return <Text style={styles.body}>{children}</Text>;
}

export function Muted({ children }: { children: ReactNode }) {
  return <Text style={styles.muted}>{children}</Text>;
}

export function PrimaryButton({
  label,
  onPress,
  disabled,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [
        styles.primary,
        pressed && { backgroundColor: colors.forestPressed },
        disabled && { opacity: 0.45 },
      ]}>
      <Text style={styles.primaryLabel}>{label}</Text>
    </Pressable>
  );
}

export function SecondaryButton({
  label,
  onPress,
  danger,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={[styles.secondary, danger && { borderColor: colors.danger }]}>
      <Text style={[styles.secondaryLabel, danger && { color: colors.danger }]}>{label}</Text>
    </Pressable>
  );
}

export function Field({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  multiline,
  autoCapitalize,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: TextInputProps['keyboardType'];
  multiline?: boolean;
  autoCapitalize?: TextInputProps['autoCapitalize'];
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onChange={(event) => {
          const next =
            'nativeEvent' in event && event.nativeEvent && 'text' in event.nativeEvent
              ? String(event.nativeEvent.text)
              : String((event as { target?: { value?: string } }).target?.value ?? '');
          if (next !== value) onChangeText(next);
        }}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType}
        multiline={multiline}
        autoCapitalize={autoCapitalize}
        style={[styles.input, multiline && { minHeight: 80, textAlignVertical: 'top' }]}
      />
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

export function ErrorText({ children }: { children?: string | null }) {
  if (!children) return null;
  return <Text style={styles.error}>{children}</Text>;
}

export function WarnBanner({ children }: { children: ReactNode }) {
  return (
    <View style={styles.warn}>
      <Text style={styles.warnText}>{children}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.paper },
  bizBar: {
    paddingHorizontal: space.lg,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.paper,
  },
  bizLabel: {
    fontFamily: 'Georgia',
    fontSize: 12,
    letterSpacing: 1,
    textTransform: 'uppercase',
    color: colors.muted,
  },
  bizName: { fontSize: 16, fontWeight: '600', color: colors.ink, marginTop: 2 },
  content: { padding: space.lg, paddingBottom: 48, gap: space.md, maxWidth: 720, width: '100%', alignSelf: 'center' },
  title: { fontFamily: 'Georgia', fontSize: 28, color: colors.ink, lineHeight: 34 },
  body: { fontSize: 16, color: colors.ink, lineHeight: 24 },
  muted: { fontSize: 14, color: colors.muted, lineHeight: 20 },
  primary: {
    backgroundColor: colors.forest,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
  },
  primaryLabel: { color: colors.white, fontSize: 16, fontWeight: '600' },
  secondary: {
    borderWidth: 1,
    borderColor: colors.line,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: 12,
    alignItems: 'center',
    backgroundColor: colors.surface,
  },
  secondaryLabel: { color: colors.ink, fontSize: 16, fontWeight: '500' },
  field: { gap: 6 },
  fieldLabel: { fontSize: 13, color: colors.muted, fontWeight: '600' },
  input: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 12,
    fontSize: 16,
    color: colors.ink,
  },
  card: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    padding: space.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 8,
  },
  error: { color: colors.danger, fontSize: 14 },
  warn: { backgroundColor: colors.warnBg, padding: 12, borderRadius: 10 },
  warnText: { color: colors.warn, fontSize: 14, lineHeight: 20 },
});

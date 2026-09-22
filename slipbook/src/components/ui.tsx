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
import { colors, fonts, radius, space } from '@/theme';

export function Screen({
  children,
  businessName,
  footer,
}: {
  children: ReactNode;
  businessName?: string | null;
  footer?: ReactNode;
}) {
  return (
    <SafeAreaView style={styles.blotter} edges={['top', 'left', 'right']}>
      <View style={styles.book}>
        <View style={styles.marginRule} pointerEvents="none" />
        {businessName ? (
          <View style={styles.bizBar}>
            <Text style={styles.brand}>SlipBook</Text>
            <Text style={styles.bizName} numberOfLines={1}>
              {businessName}
            </Text>
          </View>
        ) : null}
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled">
          {children}
        </ScrollView>
        {footer ? <View style={styles.footer}>{footer}</View> : null}
      </View>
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

export function Label({ children }: { children: ReactNode }) {
  return <Text style={styles.fieldLabel}>{children}</Text>;
}

export function Amount({ children }: { children: ReactNode }) {
  return <Text style={styles.amount}>{children}</Text>;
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
        pressed && { backgroundColor: colors.stampPressed },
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

export function GhostButton({
  label,
  onPress,
}: {
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.ghost}>
      <Text style={styles.ghostLabel}>{label}</Text>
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
  boxed,
  suggestions,
  onPickSuggestion,
}: {
  label: string;
  value: string;
  onChangeText: (v: string) => void;
  placeholder?: string;
  keyboardType?: TextInputProps['keyboardType'];
  multiline?: boolean;
  autoCapitalize?: TextInputProps['autoCapitalize'];
  boxed?: boolean;
  suggestions?: string[];
  onPickSuggestion?: (value: string) => void;
}) {
  const typed = value.trim().toLowerCase();
  const visible = (suggestions ?? []).filter((item) => item.toLowerCase() !== typed);
  return (
    <View style={[styles.field, boxed && styles.fieldBlock]}>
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
        style={[
          styles.input,
          boxed && styles.inputBoxed,
          multiline && { minHeight: 80, textAlignVertical: 'top' },
        ]}
      />
      {visible.length ? (
        <View style={styles.suggestList}>
          {visible.map((item) => (
            <Pressable
              key={item}
              onPress={() => onPickSuggestion?.(item)}
              style={styles.suggestRow}>
              <Text style={styles.suggestLabel}>{item}</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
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

export function Tabs({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <View style={styles.tabs}>
      {options.map((opt) => {
        const on = opt.id === value;
        return (
          <Pressable key={opt.id} onPress={() => onChange(opt.id)} style={[styles.tab, on && styles.tabOn]}>
            <Text style={[styles.tabLabel, on && styles.tabLabelOn]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function ChoiceWrap({
  options,
  value,
  onChange,
}: {
  options: { id: string; label: string }[];
  value: string;
  onChange: (id: string) => void;
}) {
  return (
    <View style={styles.choiceWrap}>
      {options.map((opt) => {
        const on = opt.id === value;
        return (
          <Pressable key={opt.id} onPress={() => onChange(opt.id)} style={[styles.choice, on && styles.choiceOn]}>
            <Text style={[styles.choiceLabel, on && styles.choiceLabelOn]}>{opt.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function RadioRow({
  selected,
  label,
  onPress,
}: {
  selected: boolean;
  label: string;
  onPress: () => void;
}) {
  return (
    <Pressable onPress={onPress} style={styles.radioRow}>
      <Text style={[styles.radioMark, selected && { color: colors.stamp }]}>{selected ? '●' : '○'}</Text>
      <Text style={[styles.radioLabel, selected && { color: colors.stamp }]}>{label}</Text>
    </Pressable>
  );
}

export function StatStrip({ items }: { items: { label: string; value: string }[] }) {
  return (
    <View style={styles.statStrip}>
      {items.map((item, i) => (
        <View key={item.label} style={[styles.statCell, i > 0 && styles.statCellRule]}>
          <Text style={styles.statLabel}>{item.label}</Text>
          <Text style={styles.statValue}>{item.value}</Text>
        </View>
      ))}
    </View>
  );
}

export function LedgerRow({
  kicker,
  title,
  amount,
  meta,
  onPress,
}: {
  kicker?: string;
  title: string;
  amount?: string;
  meta?: string;
  onPress?: () => void;
}) {
  const inner = (
    <View style={styles.ledgerRow}>
      {kicker ? <Text style={styles.ledgerDate}>{kicker}</Text> : null}
      <View style={styles.ledgerBody}>
        <Text style={styles.ledgerTitle}>{title}</Text>
        {meta ? <Text style={styles.ledgerMeta}>{meta}</Text> : null}
      </View>
      {amount ? <Text style={styles.ledgerAmount}>{amount}</Text> : null}
    </View>
  );
  if (onPress) return <Pressable onPress={onPress}>{inner}</Pressable>;
  return inner;
}

export function LinkRow({
  label,
  onPress,
  danger,
}: {
  label: string;
  onPress: () => void;
  danger?: boolean;
}) {
  return (
    <Pressable onPress={onPress} style={styles.linkRow}>
      <Text style={[styles.linkRowLabel, danger && { color: colors.danger }]}>{label}</Text>
      <Text style={[styles.linkRowMark, danger && { color: colors.danger }]}>›</Text>
    </Pressable>
  );
}

export function Hairline() {
  return <View style={styles.hairline} />;
}

const BOOK_PAD_LEFT = 36;
const BOOK_PAD_RIGHT = 20;

const styles = StyleSheet.create({
  blotter: {
    flex: 1,
    backgroundColor: colors.blotter,
    alignItems: 'center',
  },
  book: {
    flex: 1,
    width: '100%',
    maxWidth: 420,
    backgroundColor: colors.paper,
    position: 'relative',
    overflow: 'hidden',
    borderRadius: radius,
  },
  marginRule: {
    position: 'absolute',
    left: 22,
    top: 0,
    bottom: 0,
    width: 2,
    backgroundColor: colors.margin,
    zIndex: 2,
  },
  bizBar: {
    paddingLeft: BOOK_PAD_LEFT,
    paddingRight: BOOK_PAD_RIGHT,
    paddingTop: 10,
    paddingBottom: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
    backgroundColor: colors.paper,
  },
  brand: {
    fontFamily: fonts.serif,
    fontSize: 15,
    fontWeight: '600',
    color: colors.stamp,
  },
  bizName: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.muted,
    marginTop: 2,
  },
  scroll: { flex: 1 },
  content: {
    paddingLeft: BOOK_PAD_LEFT,
    paddingRight: BOOK_PAD_RIGHT,
    paddingTop: space.md,
    paddingBottom: 48,
    gap: space.md,
  },
  footer: {
    paddingLeft: BOOK_PAD_LEFT,
    paddingRight: BOOK_PAD_RIGHT,
    paddingTop: 12,
    paddingBottom: 16,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    backgroundColor: colors.paper,
    gap: 8,
  },
  title: {
    fontFamily: fonts.serif,
    fontSize: 30,
    fontWeight: '600',
    color: colors.ink,
    lineHeight: 36,
  },
  body: {
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.ink,
    lineHeight: 24,
  },
  muted: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.muted,
    lineHeight: 20,
  },
  amount: {
    fontFamily: fonts.mono,
    fontSize: 16,
    fontWeight: '500',
    color: colors.ink,
  },
  primary: {
    backgroundColor: colors.stamp,
    paddingVertical: 14,
    paddingHorizontal: 18,
    borderRadius: radius,
    alignItems: 'center',
  },
  primaryLabel: {
    fontFamily: fonts.sans,
    color: colors.paperHi,
    fontSize: 16,
    fontWeight: '600',
  },
  secondary: {
    borderWidth: 1,
    borderColor: colors.ink,
    paddingVertical: 12,
    paddingHorizontal: 18,
    borderRadius: radius,
    alignItems: 'center',
    backgroundColor: colors.paper,
  },
  secondaryLabel: {
    fontFamily: fonts.sans,
    color: colors.ink,
    fontSize: 16,
    fontWeight: '500',
  },
  ghost: {
    paddingVertical: 8,
    alignItems: 'center',
  },
  ghostLabel: {
    fontFamily: fonts.sans,
    color: colors.stamp,
    fontSize: 15,
    fontWeight: '500',
  },
  field: { gap: 4 },
  fieldBlock: {
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius,
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 6,
    backgroundColor: colors.paper,
    gap: 2,
  },
  inputBoxed: {
    borderBottomWidth: 0,
    paddingVertical: 6,
  },
  suggestList: {
    borderTopWidth: 1,
    borderTopColor: colors.line,
    marginTop: 4,
  },
  suggestRow: {
    paddingVertical: 8,
  },
  suggestLabel: {
    fontFamily: fonts.sans,
    fontSize: 15,
    color: colors.ink,
  },
  fieldLabel: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.muted,
    fontWeight: '500',
  },
  input: {
    backgroundColor: 'transparent',
    borderWidth: 0,
    borderBottomWidth: 1,
    borderColor: colors.line,
    borderRadius: 0,
    paddingHorizontal: 0,
    paddingVertical: 8,
    fontSize: 16,
    fontFamily: fonts.sans,
    color: colors.ink,
  },
  card: {
    backgroundColor: colors.paper,
    borderRadius: 0,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 8,
  },
  error: {
    fontFamily: fonts.sans,
    color: colors.danger,
    fontSize: 14,
    lineHeight: 20,
  },
  warn: {
    backgroundColor: colors.paper,
    paddingVertical: 8,
    paddingLeft: 12,
    borderLeftWidth: 3,
    borderLeftColor: colors.margin,
  },
  warnText: {
    fontFamily: fonts.sans,
    color: colors.ink,
    fontSize: 14,
    lineHeight: 20,
  },
  tabs: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  tab: {
    paddingVertical: 8,
    paddingHorizontal: 4,
    marginRight: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
    marginBottom: -1,
  },
  tabOn: {
    borderBottomColor: colors.margin,
  },
  tabLabel: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.muted,
  },
  tabLabelOn: {
    color: colors.ink,
    fontWeight: '600',
  },
  choiceWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choice: {
    paddingVertical: 6,
    paddingHorizontal: 2,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  choiceOn: {
    borderBottomColor: colors.margin,
  },
  choiceLabel: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.muted,
  },
  choiceLabelOn: {
    color: colors.ink,
    fontWeight: '600',
  },
  radioRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: 4,
  },
  radioMark: {
    fontFamily: fonts.sans,
    fontSize: 14,
    color: colors.muted,
    width: 16,
  },
  radioLabel: {
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.ink,
    lineHeight: 22,
  },
  statStrip: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: colors.line,
    paddingVertical: 10,
  },
  statCell: {
    flex: 1,
    gap: 2,
    paddingHorizontal: 8,
  },
  statCellRule: {
    borderLeftWidth: 1,
    borderLeftColor: colors.line,
  },
  statLabel: {
    fontFamily: fonts.sans,
    fontSize: 12,
    color: colors.muted,
    lineHeight: 14,
  },
  statValue: {
    fontFamily: fonts.mono,
    fontSize: 14,
    fontWeight: '500',
    color: colors.ink,
  },
  ledgerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  ledgerDate: {
    fontFamily: fonts.mono,
    fontSize: 12,
    color: colors.muted,
    width: 72,
    paddingTop: 2,
  },
  ledgerBody: {
    flex: 1,
    gap: 2,
  },
  ledgerTitle: {
    fontFamily: fonts.sans,
    fontSize: 15,
    fontWeight: '500',
    color: colors.ink,
  },
  ledgerMeta: {
    fontFamily: fonts.sans,
    fontSize: 13,
    color: colors.muted,
    lineHeight: 18,
  },
  ledgerAmount: {
    fontFamily: fonts.mono,
    fontSize: 14,
    fontWeight: '500',
    color: colors.ink,
  },
  linkRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.line,
  },
  linkRowLabel: {
    fontFamily: fonts.sans,
    fontSize: 16,
    color: colors.ink,
  },
  linkRowMark: {
    fontFamily: fonts.sans,
    fontSize: 18,
    color: colors.muted,
  },
  hairline: {
    height: 1,
    backgroundColor: colors.line,
  },
});

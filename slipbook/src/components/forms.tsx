import { ReactNode, useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { COPY } from '@/domain/copy';
import { colors, fonts, radius } from '@/theme';
import { useApp } from '@/session/AppProvider';

export function AdditionalInformation({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 10 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen((value) => !value)}
        style={{
          borderWidth: 1,
          borderColor: colors.line,
          borderRadius: radius,
          paddingHorizontal: 12,
          paddingVertical: 12,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          backgroundColor: colors.surface,
        }}>
        <Text
          style={{
            color: colors.ink,
            fontWeight: '600',
            fontSize: 16,
            fontFamily: fonts.sans,
          }}>
          {COPY.additionalInformation}
        </Text>
        <Text style={{ color: colors.navy, fontFamily: fonts.sans, fontSize: 16 }}>{open ? '▴' : '▾'}</Text>
      </Pressable>
      {open ? <View style={{ gap: 12 }}>{children}</View> : null}
    </View>
  );
}

export function DisclaimerBox() {
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontSize: 13, color: colors.muted, lineHeight: 19, fontFamily: fonts.sans }}>
        {COPY.disclaimer}
      </Text>
      <Text style={{ fontSize: 13, color: colors.muted, lineHeight: 19, fontFamily: fonts.sans }}>
        {COPY.privacy}
      </Text>
    </View>
  );
}

export function ToastHost() {
  const { toast } = useApp();
  if (!toast) return null;
  return (
    <View
      style={{
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: 28,
        backgroundColor: colors.navy,
        padding: 14,
        borderRadius: radius,
        maxWidth: 420,
        alignSelf: 'center',
        pointerEvents: 'none',
      }}>
      <Text style={{ color: colors.white, textAlign: 'center', fontFamily: fonts.sans, fontSize: 15 }}>
        {toast.message}
      </Text>
    </View>
  );
}

export function KeepAdditionalOpenOnMount() {
  const { additionalInfoOpen } = useApp();
  useEffect(() => {
    // session flag is owned by provider; this component exists so screens can read it.
  }, [additionalInfoOpen]);
  return null;
}

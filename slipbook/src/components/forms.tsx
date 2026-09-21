import { ReactNode, useEffect } from 'react';
import { Pressable, Text, View } from 'react-native';
import { COPY } from '@/domain/copy';
import { colors, fonts, radius } from '@/theme';
import { useApp } from '@/session/AppProvider';

export function AdditionalInformation({ children }: { children: ReactNode }) {
  const { additionalInfoOpen, setAdditionalInfoOpen } = useApp();
  return (
    <View style={{ gap: 10 }}>
      <Pressable onPress={() => setAdditionalInfoOpen(true)} style={{ paddingVertical: 8 }}>
        <Text
          style={{
            color: colors.stamp,
            fontWeight: '600',
            fontSize: 16,
            fontFamily: fonts.sans,
          }}>
          {COPY.additionalInformation}
          {additionalInfoOpen ? '' : ' ▾'}
        </Text>
      </Pressable>
      {additionalInfoOpen ? <View style={{ gap: 12 }}>{children}</View> : null}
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
        backgroundColor: colors.stamp,
        padding: 14,
        borderRadius: radius,
        maxWidth: 420,
        alignSelf: 'center',
        pointerEvents: 'none',
      }}>
      <Text style={{ color: colors.paperHi, textAlign: 'center', fontFamily: fonts.sans, fontSize: 15 }}>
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

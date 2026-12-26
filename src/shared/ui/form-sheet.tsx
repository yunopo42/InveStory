import { Image } from 'expo-image';
import { useState, type ReactNode } from 'react';
import { KeyboardAvoidingView, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { cloudImages, type Picture } from '@/assets/images/places/manifest';
import { MaxContentWidth, Radius, Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';

import { ActionButton } from './action-button';
import { successFeedback } from './haptics';
import { Icon } from './icon';
import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

interface FormSheetProps {
  title: string;
  /** Kaydın köyde gittiği yapı. Seçim değişince resim de değişir. */
  picture?: Picture;
  children: ReactNode;
  /** Formu denetler ve kaydeder. Hata varsa `false` döner, sayfa açık kalır. */
  onSubmit: () => Promise<boolean>;
  onClose: () => void;
  /** Verilmezse "Kaydet". */
  submitLabel?: string;
  /** Verilmezse "Vazgeç" ve formu kapatır. */
  cancel?: { label: string; onPress: () => void };
  /** Adımlı formda adım. Değişince sayfa başa döner. */
  page?: number;
  /** Verilirse silme düğmesi çıkar; silmeden önce `question` sorulur. */
  removal?: { label: string; question: string; onConfirm: () => Promise<void> };
}

/** Bütün kayıt formlarının ortak sayfası: başlık, kaydet, vazgeç ve onaylı silme. */
export function FormSheet({
  title,
  picture,
  children,
  onSubmit,
  onClose,
  submitLabel = 'Kaydet',
  cancel = { label: 'Vazgeç', onPress: onClose },
  page,
  removal,
}: FormSheetProps) {
  const theme = useTheme();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const run = async (action: () => Promise<boolean>, failureText: string) => {
    setBusy(true);
    setFailure(null);
    try {
      if (await action()) {
        successFeedback();
        onClose();
        return;
      }
    } catch {
      setFailure(failureText);
    }
    setBusy(false);
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <ThemedView type="sky" style={styles.fill}>
          <SafeAreaView edges={['top', 'left', 'right']} style={styles.fill}>
            <View style={styles.header}>
              <Image source={cloudImages[0]} accessible={false} style={[styles.cloud, styles.leftCloud]} />
              <Image source={cloudImages[1]} accessible={false} style={[styles.cloud, styles.rightCloud]} />
              <ThemedText
                type="title"
                accessibilityRole="header"
                themeColor="onSky"
                style={styles.title}>
                {title}
              </ThemedText>
              {picture && (
                <Animated.View key={picture.source} entering={ZoomIn.duration(220)} style={styles.picture}>
                  <Image source={picture.source} accessible={false} style={styles.fill} />
                </Animated.View>
              )}
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Formu kapat"
                disabled={busy}
                onPress={onClose}
                style={({ pressed }) => pressed && styles.pressed}>
                <ThemedView type="backgroundElement" style={styles.close}>
                  <Icon name="close" size={20} />
                </ThemedView>
              </Pressable>
            </View>
            <ThemedView style={styles.sheet}>
              <KeyboardAvoidingView behavior="padding" style={styles.fill}>
                <ScrollView
                  key={page}
                  keyboardShouldPersistTaps="handled"
                  style={styles.fill}
                  contentContainerStyle={styles.content}>
                  {children}
                  {removal && !confirming && (
                    <ActionButton
                      label={removal.label}
                      icon="remove"
                      disabled={busy}
                      onPress={() => setConfirming(true)}
                    />
                  )}
                </ScrollView>
                <ThemedView
                  type="backgroundElement"
                  style={[styles.footer, { borderTopColor: theme.border }]}>
                  <SafeAreaView edges={['bottom']} style={styles.actions}>
                    {failure && (
                      <ThemedText themeColor="danger" accessibilityLiveRegion="polite">
                        {failure}
                      </ThemedText>
                    )}
                    {removal && confirming ? (
                      <>
                        <ThemedText accessibilityLiveRegion="polite">{removal.question}</ThemedText>
                        <View style={styles.buttons}>
                          <ActionButton label="Vazgeç" disabled={busy} onPress={() => setConfirming(false)} />
                          <ActionButton
                            label="Evet, sil"
                            danger
                            disabled={busy}
                            onPress={() =>
                              run(async () => {
                                await removal.onConfirm();
                                return true;
                              }, 'Silinemedi. Tekrar dene.')
                            }
                          />
                        </View>
                      </>
                    ) : (
                      <View style={styles.buttons}>
                        <ActionButton label={cancel.label} disabled={busy} onPress={cancel.onPress} />
                        <ActionButton
                          label={submitLabel}
                          primary
                          disabled={busy}
                          onPress={() => run(onSubmit, 'Kaydedilemedi. Tekrar dene.')}
                        />
                      </View>
                    )}
                  </SafeAreaView>
                </ThemedView>
              </KeyboardAvoidingView>
            </ThemedView>
          </SafeAreaView>
        </ThemedView>
      </SafeAreaProvider>
    </Modal>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  header: {
    width: '100%',
    maxWidth: MaxContentWidth,
    minHeight: 104,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
    paddingHorizontal: Spacing.three,
    paddingBottom: Spacing.two,
  },
  cloud: {
    position: 'absolute',
    pointerEvents: 'none',
  },
  leftCloud: {
    left: -70,
    bottom: -90,
    width: 220,
    height: 220,
  },
  rightCloud: {
    right: -30,
    bottom: -80,
    width: 200,
    height: 200,
  },
  title: {
    flex: 1,
  },
  picture: {
    width: 104,
    height: 104,
    marginBottom: -Spacing.three,
  },
  close: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 22,
  },
  pressed: {
    opacity: 0.6,
  },
  sheet: {
    flex: 1,
    overflow: 'hidden',
    borderTopLeftRadius: Radius.large,
    borderTopRightRadius: Radius.large,
    borderCurve: 'continuous',
  },
  content: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.four,
    padding: Spacing.three,
    paddingTop: Spacing.four,
  },
  footer: {
    padding: Spacing.three,
    borderTopWidth: 1,
  },
  actions: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    gap: Spacing.two,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});

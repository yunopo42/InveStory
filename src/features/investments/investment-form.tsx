import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';

import { Spacing } from '@/shared/theme/theme';
import type { Investment, InvestmentKind } from '@/shared/types';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { ActionButton } from './action-button';
import { today } from './date';
import { Field, TextField } from './form-field';
import { initialValues, readForm, type FormErrors, type FormValues } from './form-values';
import { kindLabels } from './kind-info';
import { formatTl, parseTl } from './money';
import { KIND_ORDER } from './treasure';

/** iOS'un rakam klavyesinde nokta yoktur, tarih için noktalamalı klavye gerekir. */
const DATE_KEYBOARD = Platform.select({
  ios: 'numbers-and-punctuation',
  android: 'numeric',
  default: 'default',
} as const);

interface InvestmentFormProps {
  /** Düzenlenecek yatırım. Yeni yatırım eklerken `null`. */
  investment: Investment | null;
  onSave: (investment: Investment) => Promise<void>;
  onRemove: (id: string) => Promise<void>;
  onClose: () => void;
}

function newId(): string {
  return `inv-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function amountHint(input: string): string | undefined {
  const kurus = parseTl(input);
  return kurus === null ? undefined : `${formatTl(kurus)} olarak kaydedilir.`;
}

export function InvestmentForm({ investment, onSave, onRemove, onClose }: InvestmentFormProps) {
  // Kimlik form açılırken belirlenir; Kaydet'e iki kez basılsa da tek kayıt oluşur.
  const [id] = useState(() => investment?.id ?? newId());
  const [values, setValues] = useState(() => initialValues(investment, today()));
  const [errors, setErrors] = useState<FormErrors>({});
  const [confirmingRemove, setConfirmingRemove] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const change = (field: keyof FormValues) => (value: string) => {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  };

  const run = async (action: () => Promise<void>, failureText: string) => {
    setBusy(true);
    setFailure(null);
    try {
      await action();
      onClose();
    } catch {
      setFailure(failureText);
      setBusy(false);
    }
  };

  const submit = () => {
    const result = readForm(values, today());
    if (!result.ok) {
      setErrors(result.errors);
      return;
    }
    run(() => onSave({ id, ...result.investment }), 'Yatırım kaydedilemedi. Tekrar dene.');
  };

  return (
    <Modal animationType="slide" onRequestClose={onClose}>
      <SafeAreaProvider>
        <ThemedView style={styles.fill}>
          <SafeAreaView style={styles.fill}>
            <KeyboardAvoidingView behavior="padding" style={styles.fill}>
              <ScrollView
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.content}>
                <ThemedText type="subtitle">
                  {investment ? 'Yatırımı düzenle' : 'Yatırım ekle'}
                </ThemedText>

                <TextField
                  label="Ad"
                  placeholder="Örneğin gram altın"
                  maxLength={40}
                  value={values.name}
                  onChangeText={change('name')}
                  error={errors.name}
                />
                <Field label="Tür">
                  <KindPicker
                    selected={values.kind}
                    onSelect={(kind) => setValues((current) => ({ ...current, kind }))}
                  />
                </Field>
                <TextField
                  label="Ödenen tutar (TL)"
                  placeholder="Örneğin 12.000"
                  keyboardType="decimal-pad"
                  value={values.cost}
                  onChangeText={change('cost')}
                  error={errors.cost}
                  hint={amountHint(values.cost)}
                />
                <TextField
                  label="Bugünkü değer (TL)"
                  placeholder="Örneğin 13.500"
                  keyboardType="decimal-pad"
                  value={values.currentValue}
                  onChangeText={change('currentValue')}
                  error={errors.currentValue}
                  hint={amountHint(values.currentValue)}
                />
                <TextField
                  label="Alış tarihi"
                  placeholder="GG.AA.YYYY"
                  keyboardType={DATE_KEYBOARD}
                  value={values.purchasedAt}
                  onChangeText={change('purchasedAt')}
                  error={errors.purchasedAt}
                />

                {failure && <ThemedText accessibilityLiveRegion="polite">{failure}</ThemedText>}

                {investment && confirmingRemove ? (
                  <>
                    <ThemedText accessibilityLiveRegion="polite">
                      {`"${investment.name}" silinsin mi? Bu işlem geri alınamaz.`}
                    </ThemedText>
                    <View style={styles.buttons}>
                      <ActionButton
                        label="Vazgeç"
                        disabled={busy}
                        onPress={() => setConfirmingRemove(false)}
                      />
                      <ActionButton
                        label="Evet, sil"
                        primary
                        disabled={busy}
                        onPress={() =>
                          run(() => onRemove(investment.id), 'Yatırım silinemedi. Tekrar dene.')
                        }
                      />
                    </View>
                  </>
                ) : (
                  <>
                    <View style={styles.buttons}>
                      <ActionButton label="Vazgeç" disabled={busy} onPress={onClose} />
                      <ActionButton label="Kaydet" primary disabled={busy} onPress={submit} />
                    </View>
                    {investment && (
                      <ActionButton
                        label="Yatırımı sil"
                        disabled={busy}
                        onPress={() => setConfirmingRemove(true)}
                      />
                    )}
                  </>
                )}
              </ScrollView>
            </KeyboardAvoidingView>
          </SafeAreaView>
        </ThemedView>
      </SafeAreaProvider>
    </Modal>
  );
}

interface KindPickerProps {
  selected: InvestmentKind;
  onSelect: (kind: InvestmentKind) => void;
}

function KindPicker({ selected, onSelect }: KindPickerProps) {
  return (
    <View accessibilityRole="radiogroup" accessibilityLabel="Tür" style={styles.kinds}>
      {KIND_ORDER.map((kind) => (
        <Pressable
          key={kind}
          accessibilityRole="radio"
          aria-checked={kind === selected}
          onPress={() => onSelect(kind)}>
          <ThemedView type={kind === selected ? 'text' : 'backgroundElement'} style={styles.kind}>
            <ThemedText type="small" themeColor={kind === selected ? 'background' : 'text'}>
              {kindLabels[kind]}
            </ThemedText>
          </ThemedView>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: {
    flex: 1,
  },
  content: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    gap: Spacing.three,
    padding: Spacing.three,
  },
  kinds: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.two,
  },
  kind: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Spacing.four,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});

import type { ReactNode } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { dayBefore, formatDate } from '@/shared/format/date';
import { formatTl, parseTl } from '@/shared/format/money';
import { BodyFont, HeadingFont, Radius, Spacing } from '@/shared/theme/theme';
import { useTheme } from '@/shared/theme/use-theme';
import type { DateString } from '@/shared/types';

import { ThemedText } from './themed-text';
import { ThemedView } from './themed-view';

interface FieldProps {
  label: string;
  error?: string;
  /** Kaydetmeyi engellemeyen uyarı: "kontrol et". */
  warning?: string;
  hint?: string;
}

/** Etiket, alan ve altındaki hata ya da ipucu. */
export function Field({ label, error, warning, hint, children }: FieldProps & { children: ReactNode }) {
  return (
    <View style={styles.field}>
      <ThemedText type="smallBold">{label}</ThemedText>
      {children}
      {warning && !error && (
        <ThemedText type="small" themeColor="warning" accessibilityLiveRegion="polite">
          {`⚠ ${warning}`}
        </ThemedText>
      )}
      {(error ?? hint) && (
        <ThemedText
          type="small"
          themeColor={error ? 'danger' : 'textSecondary'}
          accessibilityLiveRegion="polite">
          {error ? `⚠ ${error}` : hint}
        </ThemedText>
      )}
    </View>
  );
}

interface TextFieldProps extends FieldProps, TextInputProps {
  /** Alanın içinde, sağda duran birim: "gr". */
  suffix?: string;
}

export function TextField({ label, error, warning, hint, suffix, style, ...inputProps }: TextFieldProps) {
  const theme = useTheme();

  const input = (
    <TextInput
      accessibilityLabel={label}
      placeholderTextColor={theme.textSecondary}
      style={[
        styles.input,
        {
          color: theme.text,
          backgroundColor: theme.backgroundElement,
          borderColor: error ? theme.danger : warning ? theme.warning : theme.border,
        },
        suffix !== undefined && styles.withSuffix,
        inputProps.multiline && styles.multiline,
        style,
      ]}
      {...inputProps}
    />
  );

  return (
    <Field label={label} error={error} warning={warning} hint={hint}>
      {suffix === undefined ? (
        input
      ) : (
        <View>
          {input}
          <View style={styles.suffix}>
            <ThemedText themeColor="textSecondary">{suffix}</ThemedText>
          </View>
        </View>
      )}
    </Field>
  );
}

type InputProps = FieldProps & Pick<TextInputProps, 'value' | 'onChangeText' | 'placeholder'>;

/** TL tutarı. Okunabilen tutarın nasıl kaydedileceğini altında gösterir. `main`: formun asıl tutarı. */
export function AmountField({ main, ...props }: InputProps & { main?: boolean }) {
  const kurus = parseTl(props.value ?? '');
  const hint = kurus === null ? props.hint : `${formatTl(kurus)} olarak kaydedilir.`;
  return (
    <TextField
      keyboardType="decimal-pad"
      placeholder={main ? '0' : undefined}
      style={main && styles.main}
      {...props}
      hint={hint}
    />
  );
}

/** iOS'un rakam klavyesinde nokta yoktur, tarih için noktalamalı klavye gerekir. */
const DATE_KEYBOARD = Platform.select({
  ios: 'numbers-and-punctuation',
  android: 'numeric',
  default: 'default',
} as const);

/** `today` verilirse "Bugün" ve "Dün" düğmeleri çıkar. */
export function DateField({ today, ...props }: InputProps & { today?: DateString }) {
  const shortcuts = today
    ? [
        { label: 'Bugün', value: formatDate(today) },
        { label: 'Dün', value: formatDate(dayBefore(today)) },
      ]
    : [];

  return (
    <View style={styles.date}>
      <View style={styles.grow}>
        <TextField keyboardType={DATE_KEYBOARD} placeholder="GG.AA.YYYY" {...props} />
      </View>
      {shortcuts.map(({ label, value }) => (
        <Pressable key={label} accessibilityRole="button" onPress={() => props.onChangeText?.(value)}>
          <ThemedView
            type={props.value === value ? 'accentSoft' : 'backgroundSelected'}
            style={styles.shortcut}>
            <ThemedText type="smallBold">{label}</ThemedText>
          </ThemedView>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  field: {
    gap: Spacing.one + Spacing.half,
  },
  input: {
    minHeight: 52,
    paddingHorizontal: Spacing.three,
    borderWidth: 2,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
    fontFamily: BodyFont,
    fontSize: 16,
  },
  multiline: {
    paddingVertical: 14,
    textAlignVertical: 'top',
  },
  withSuffix: {
    paddingRight: Spacing.five + Spacing.three,
  },
  suffix: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    right: Spacing.three,
    justifyContent: 'center',
    pointerEvents: 'none',
  },
  main: {
    minHeight: 76,
    fontFamily: HeadingFont,
    fontSize: 34,
    textAlign: 'center',
  },
  date: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  grow: {
    flex: 1,
  },
  shortcut: {
    minHeight: 52,
    // Alanın etiketi kadar aşağıda durur.
    marginTop: 27,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
});

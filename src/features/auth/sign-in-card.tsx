import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { useAccount } from '@/shared/account/account-provider';
import { checkCredentials, MIN_PASSWORD, type CredentialErrors } from '@/shared/account/auth-errors';
import { Radius, Spacing } from '@/shared/theme/theme';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { TextField } from '@/shared/ui/form-field';
import { successFeedback, tapFeedback } from '@/shared/ui/haptics';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { openFailureText } from './sync-text';

type Mode = 'new' | 'known';

const modes: readonly { value: Mode; label: string }[] = [
  { value: 'new', label: 'Hesap aç' },
  { value: 'known', label: 'Giriş yap' },
];

/** Giriş ve hesap açma formu. Köy hesaptan alınırken de burada beklenir. */
export function SignInCard() {
  const { stage, email: openedEmail, openFailure, deviceHasVillage, ...account } = useAccount();
  const [mode, setMode] = useState<Mode>('new');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  /** Kullanıcı seçene kadar: yeni hesaba taşınır, var olan hesaba karışmaz. */
  const [bringChoice, setBringChoice] = useState<'yes' | 'no' | null>(null);
  const [errors, setErrors] = useState<CredentialErrors>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isNew = mode === 'new';
  const bring = bringChoice ?? (isNew ? 'yes' : 'no');

  if (stage === 'opening') {
    return (
      <Card style={styles.card}>
        <ThemedText type="heading" accessibilityRole="header">
          {openFailure ? 'Köyüne ulaşamadım' : 'Köyün hazırlanıyor…'}
        </ThemedText>
        <ThemedText accessibilityLiveRegion="polite">
          {openFailure ? openFailureText(openFailure) : `${openedEmail} hesabındaki kayıtlar bu cihaza alınıyor.`}
        </ThemedText>
        {openFailure && (
          <View style={styles.buttons}>
            <ActionButton label="Başka hesap" onPress={() => account.signOut(true)} />
            <ActionButton label="Tekrar dene" primary onPress={account.retryOpening} />
          </View>
        )}
      </Card>
    );
  }

  const submit = async () => {
    const found = checkCredentials(email, password, isNew);
    setErrors(found ?? {});
    setFailure(null);
    if (found) return;
    setBusy(true);
    const credentials = { email: email.trim(), password, bring: deviceHasVillage && bring === 'yes' };
    const result = await (isNew ? account.signUp(credentials) : account.signIn(credentials));
    if (result.ok) successFeedback();
    else setFailure(result.text);
    setBusy(false);
  };

  return (
    <Card style={styles.card}>
      <ThemedView type="backgroundSelected" accessibilityRole="tablist" style={styles.modes}>
        {modes.map(({ value, label }) => {
          const chosen = value === mode;
          return (
            <Pressable
              key={value}
              accessibilityRole="tab"
              aria-selected={chosen}
              onPress={() => {
                tapFeedback();
                setMode(value);
                setErrors({});
                setFailure(null);
              }}
              style={styles.fill}>
              <ThemedView type={chosen ? 'backgroundElement' : 'backgroundSelected'} style={styles.mode}>
                <ThemedText type="smallBold" themeColor={chosen ? 'text' : 'textSecondary'}>
                  {label}
                </ThemedText>
              </ThemedView>
            </Pressable>
          );
        })}
      </ThemedView>
      <TextField
        label="Mail adresin"
        placeholder="adin@ornek.com"
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          setErrors((current) => ({ ...current, email: undefined }));
        }}
        error={errors.email}
        keyboardType="email-address"
        inputMode="email"
        autoCapitalize="none"
        autoCorrect={false}
        autoComplete="email"
        textContentType="emailAddress"
        maxLength={200}
        returnKeyType="next"
      />
      <View style={styles.password}>
        <TextField
          label="Şifren"
          value={password}
          onChangeText={(value) => {
            setPassword(value);
            setErrors((current) => ({ ...current, password: undefined }));
          }}
          error={errors.password}
          hint={isNew ? `En az ${MIN_PASSWORD} karakter. Şifre yenileme henüz yok, bir yere not et.` : undefined}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete={isNew ? 'new-password' : 'current-password'}
          textContentType={isNew ? 'newPassword' : 'password'}
          maxLength={72}
          returnKeyType="go"
          onSubmitEditing={submit}
          style={styles.passwordInput}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={visible ? 'Şifreyi gizle' : 'Şifreyi göster'}
          onPress={() => setVisible(!visible)}
          style={({ pressed }) => [styles.reveal, pressed && styles.pressed]}>
          <ThemedText type="smallBold" themeColor="primary">
            {visible ? 'Gizle' : 'Göster'}
          </ThemedText>
        </Pressable>
      </View>
      {deviceHasVillage && (
        <ChipPicker
          label="Bu cihazda bir köyün var"
          options={[
            { value: 'yes', label: 'Hesabıma taşı' },
            { value: 'no', label: 'Burada kalsın' },
          ]}
          selected={bring}
          onSelect={setBringChoice}
          hint={
            bring === 'yes'
              ? 'Kayıtların hesabına eklenir, her cihazında görünür.'
              : 'Hesabın ayrı açılır. Bu köyü hesapsız devam edince görürsün.'
          }
        />
      )}
      {failure && (
        <ThemedText themeColor="danger" accessibilityLiveRegion="polite">
          {`⚠ ${failure}`}
        </ThemedText>
      )}
      <ActionButton
        label={busy ? 'Bekle…' : isNew ? 'Hesabımı aç' : 'Giriş yap'}
        primary
        disabled={busy}
        onPress={submit}
      />
      <View style={styles.without}>
        <ActionButton label="Hesapsız devam et" disabled={busy} onPress={account.continueWithoutAccount} />
        <ThemedText type="small" themeColor="textSecondary" style={styles.centered}>
          Hesapsız kullanırsan kayıtların yalnızca bu cihazda durur.
        </ThemedText>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
    padding: Spacing.three + Spacing.one,
  },
  fill: {
    flex: 1,
  },
  modes: {
    flexDirection: 'row',
    padding: Spacing.one,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  mode: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radius.small + Spacing.half,
    borderCurve: 'continuous',
  },
  password: {
    position: 'relative',
  },
  passwordInput: {
    paddingRight: 84,
  },
  reveal: {
    position: 'absolute',
    // Alanın etiketi kadar aşağıda durur.
    top: 27,
    right: Spacing.one,
    minHeight: 52,
    justifyContent: 'center',
    paddingHorizontal: Spacing.two + Spacing.one,
  },
  pressed: {
    opacity: 0.6,
  },
  without: {
    gap: Spacing.two,
  },
  centered: {
    textAlign: 'center',
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
});

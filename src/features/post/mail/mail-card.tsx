import * as Clipboard from 'expo-clipboard';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { Radius, Spacing } from '@/shared/theme/theme';
import { ActionButton } from '@/shared/ui/action-button';
import { Card } from '@/shared/ui/card';
import { ChipPicker } from '@/shared/ui/chip-picker';
import { successFeedback } from '@/shared/ui/haptics';
import { ThemedText } from '@/shared/ui/themed-text';
import { ThemedView } from '@/shared/ui/themed-view';

import { FILTER_WORDS, forwardSteps, serviceOptions, type MailService } from './forward-steps';
import { useMail } from './mail-provider';
import type { MailNotice } from './read-incoming';

/** "Mailden otomatik al": kişisel adresi açar, yönlendirmeyi anlatır, gelen maillere bakar. */
export function MailCard() {
  const { address, busy, status, open, close, check } = useMail();
  const [guide, setGuide] = useState(false);
  const [closing, setClosing] = useState(false);

  if (!address) {
    return (
      <Card style={styles.card}>
        <Title />
        <ThemedText>
          Sana özel bir adres açarım. Banka ve alışveriş maillerini oraya yönlendirirsen eksik kayıtların
          kendiliğinden buraya düşer.
        </ThemedText>
        <ThemedText type="small" themeColor="textSecondary">
          Posta kutuna girmem, yalnızca yönlendirdiğin mailleri görürüm. Mailler telefonunda okunur; mail servisimiz
          Resend bir kopyasını 30 gün saklar.
        </ThemedText>
        <ActionButton label={busy ? 'Açılıyor…' : 'Adresimi aç'} icon="mail" disabled={busy} onPress={open} />
        <Status status={status} />
      </Card>
    );
  }

  return (
    <Card style={styles.card}>
      <Title />
      <CopyBox label="Mail adresin" value={address} />
      <View style={styles.buttons}>
        <ActionButton label={busy ? 'Bakıyorum…' : 'Şimdi bak'} icon="mail" disabled={busy} onPress={() => check(true)} />
        <ActionButton label={guide ? 'Anlatımı kapat' : 'Nasıl kurarım?'} onPress={() => setGuide(!guide)} />
      </View>
      <Status status={status} />
      {guide && <Guide />}
      {closing ? (
        <>
          <ThemedText accessibilityLiveRegion="polite">
            Adres kapansın mı? Bekleyen mailler silinir, yeniden açarsan başka bir adres alırsın. Kayıtların kalır.
          </ThemedText>
          <View style={styles.buttons}>
            <ActionButton label="Vazgeç" disabled={busy} onPress={() => setClosing(false)} />
            <ActionButton
              label="Adresi kapat"
              danger
              disabled={busy}
              onPress={async () => {
                await close();
                setClosing(false);
              }}
            />
          </View>
        </>
      ) : (
        guide && <ActionButton label="Adresi kapat" icon="remove" disabled={busy} onPress={() => setClosing(true)} />
      )}
    </Card>
  );
}

function Title() {
  return (
    <ThemedText type="heading" accessibilityRole="header">
      Mailden otomatik al
    </ThemedText>
  );
}

function Status({ status }: Pick<ReturnType<typeof useMail>, 'status'>) {
  if (!status) return null;
  return (
    <ThemedText
      type="small"
      themeColor={status.failed ? 'danger' : 'textSecondary'}
      accessibilityLiveRegion="polite">
      {status.text}
    </ThemedText>
  );
}

function Guide() {
  const [service, setService] = useState<MailService>('gmail');
  return (
    <View style={styles.guide}>
      <ChipPicker label="Hangi maili kullanıyorsun?" options={serviceOptions} selected={service} onSelect={setService} />
      {forwardSteps[service].map((step, index) => (
        <View key={step} style={styles.step}>
          <ThemedText type="smallBold" themeColor="primary" style={styles.number}>
            {index + 1}
          </ThemedText>
          <ThemedText type="small" style={styles.stepText}>
            {step}
          </ThemedText>
        </View>
      ))}
      {service === 'gmail' && <CopyBox label="Filtredeki sözler" value={FILTER_WORDS} />}
    </View>
  );
}

/** Uzun basmadan, düğmeyle kopyalanan yazı. */
function CopyBox({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState<boolean | null>(null);
  const copy = async () => {
    const done = await Clipboard.setStringAsync(value).catch(() => false);
    setCopied(done);
    if (done) successFeedback();
  };

  return (
    <ThemedView type="background" style={styles.box}>
      <View style={styles.boxText}>
        <ThemedText type="small" themeColor="textSecondary">
          {copied === false ? 'Kopyalanamadı, yazıyı seçerek kopyala' : label}
        </ThemedText>
        <ThemedText type="smallBold" selectable>
          {value}
        </ThemedText>
      </View>
      <View>
        <ActionButton label={copied ? 'Kopyalandı' : 'Kopyala'} onPress={copy} />
      </View>
    </ThemedView>
  );
}

/** Kullanıcının bakması gereken mail: Gmail onayı ya da okunamayan ekstre. */
export function NoticeCard({ notice }: { notice: MailNotice }) {
  const { busy, dismiss } = useMail();
  const { id, title, text, link } = notice;
  return (
    <Card style={styles.card}>
      <ThemedText type="smallBold">{title}</ThemedText>
      <ThemedText type="small" themeColor="textSecondary">
        {text}
      </ThemedText>
      <View style={styles.buttons}>
        {link && <ActionButton label="Onay sayfasını aç" primary onPress={() => WebBrowser.openBrowserAsync(link)} />}
        <ActionButton label={link ? 'Kapat' : 'Tamam'} disabled={busy} onPress={() => dismiss(id)} />
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.three,
  },
  buttons: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  guide: {
    gap: Spacing.two + Spacing.one,
  },
  step: {
    flexDirection: 'row',
    gap: Spacing.two,
  },
  number: {
    width: 18,
    textAlign: 'center',
  },
  stepText: {
    flex: 1,
  },
  box: {
    gap: Spacing.two,
    padding: Spacing.three,
    borderRadius: Radius.medium,
    borderCurve: 'continuous',
  },
  boxText: {
    gap: Spacing.half,
  },
});

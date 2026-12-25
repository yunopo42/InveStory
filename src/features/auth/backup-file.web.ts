import * as DocumentPicker from 'expo-document-picker';

/** Yedeği tarayıcının indirilenler klasörüne kaydeder. */
export async function saveBackupFile(name: string, content: string): Promise<void> {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

/** Seçilen dosyanın içeriği. Kullanıcı vazgeçerse `null`. */
export async function pickBackupFile(): Promise<string | null> {
  const { assets } = await DocumentPicker.getDocumentAsync({ type: 'application/json' });
  return assets?.[0].file?.text() ?? null;
}

import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

/** Yedeği telefonun paylaşma menüsüne verir; kullanıcı istediği yere kaydeder. */
export async function saveBackupFile(name: string, content: string): Promise<void> {
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  file.write(content);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'application/json',
    UTI: 'public.json',
    dialogTitle: 'Yedeği kaydet',
  });
}

/** Seçilen dosyanın içeriği. Kullanıcı vazgeçerse `null`. */
export async function pickBackupFile(): Promise<string | null> {
  // Bazı telefonlar JSON dosyasının türünü tanımaz; içeriğe zaten okurken bakılır.
  const { assets } = await DocumentPicker.getDocumentAsync({ type: '*/*' });
  return assets ? new File(assets[0].uri).text() : null;
}

import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';

/** Seçilen dosyanın baytları. Kullanıcı vazgeçerse `null`. Dosyanın geçici kopyası okununca silinir. */
export async function pickStatement(): Promise<Uint8Array | null> {
  // Bankalar aynı dosyayı farklı türlerle verir; tür, içeriğe bakılarak anlaşılır.
  const { assets } = await DocumentPicker.getDocumentAsync({ type: '*/*' });
  if (!assets) return null;
  const file = new File(assets[0].uri);
  try {
    return await file.bytes();
  } finally {
    try {
      file.delete();
    } catch {
      // Geçici klasörü telefon da temizler.
    }
  }
}

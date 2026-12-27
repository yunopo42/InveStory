import * as DocumentPicker from 'expo-document-picker';

/** Seçilen dosyanın baytları. Kullanıcı vazgeçerse `null`. */
export async function pickStatement(): Promise<Uint8Array | null> {
  const { assets } = await DocumentPicker.getDocumentAsync({ type: '*/*', base64: false });
  const file = assets?.[0].file;
  return file ? new Uint8Array(await file.arrayBuffer()) : null;
}

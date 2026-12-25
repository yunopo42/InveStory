import { Asset } from 'expo-asset';
import { File } from 'expo-file-system';

/** Uygulamayla gelen dosyayı okur. */
export async function readFile(moduleId: number): Promise<ArrayBuffer> {
  const { localUri } = await Asset.fromModule(moduleId).downloadAsync();
  if (localUri === null) throw new Error('Model dosyası bulunamadı.');
  return new File(localUri).arrayBuffer();
}

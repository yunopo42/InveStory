import { Asset } from 'expo-asset';

/** Uygulamayla gelen dosyayı okur. */
export async function readFile(moduleId: number): Promise<ArrayBuffer> {
  const response = await fetch(Asset.fromModule(moduleId).uri);
  if (!response.ok) throw new Error('Model dosyası bulunamadı.');
  return response.arrayBuffer();
}

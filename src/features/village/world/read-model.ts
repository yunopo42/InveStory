/** Modelin ayrı boyanan ya da ayrı hareket eden bir parçası. */
export interface ModelPart {
  name: string;
  /** Köşe başına dört tam sayı; dördüncüsü yalnızca hizalama içindir. */
  positions: Int16Array;
  /** Köşe başına kırmızı, yeşil, mavi ve saydamlık. */
  colors: Uint8Array;
  indices: Uint16Array | Uint32Array;
  /** Parçanın eklem noktası (three ekseninde). */
  position: [number, number, number];
}

/** Dosyada konumlar bu kadar büyütülmüş tam sayı olarak durur. */
export const MODEL_SCALE = 1 / 2048;

interface ModelDocument {
  nodes: { name: string; mesh: number; translation: [number, number, number] }[];
  meshes: { primitives: { attributes: { POSITION: number; COLOR_0: number }; indices: number }[] }[];
  accessors: { bufferView: number; componentType: number; count: number }[];
  bufferViews: { byteOffset: number; byteLength: number }[];
}

const UNSIGNED_INT = 5125;

/**
 * `tools/models/bake.py` çıktısını okur. Genel bir GLB okuyucusu değildir: dokusuz, ışığı köşe
 * rengine işlenmiş modellerimiz için yeterlidir ve telefonda ek kod gerektirmez.
 */
export function readModel(file: ArrayBuffer): ModelPart[] {
  const header = new DataView(file);
  if (header.byteLength < 20 || header.getUint32(0, true) !== 0x46546c67) {
    throw new Error('Model dosyası okunamadı.');
  }
  const jsonLength = header.getUint32(12, true);
  let json = '';
  for (const code of new Uint8Array(file, 20, jsonLength)) json += String.fromCharCode(code);
  const document = JSON.parse(json) as ModelDocument;
  const binary = 20 + jsonLength + 8;

  /** Parça kendi belleğini taşır; ekran kartına bütün dosya gönderilmez. */
  const bytes = (accessor: number): ArrayBuffer => {
    const view = document.bufferViews[document.accessors[accessor].bufferView];
    return file.slice(binary + view.byteOffset, binary + view.byteOffset + view.byteLength);
  };

  return document.nodes.map(({ name, mesh, translation }) => {
    const { attributes, indices } = document.meshes[mesh].primitives[0];
    const wide = document.accessors[indices].componentType === UNSIGNED_INT;
    return {
      name,
      positions: new Int16Array(bytes(attributes.POSITION)),
      colors: new Uint8Array(bytes(attributes.COLOR_0)),
      indices: wide ? new Uint32Array(bytes(indices)) : new Uint16Array(bytes(indices)),
      position: translation,
    };
  });
}

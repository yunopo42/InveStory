let supported: boolean | undefined;

/** Bazı tarayıcılarda ya da ekran kartı kapalıyken WebGL yoktur. */
export function canRender3D(): boolean {
  // Sayfa sunucuda hazırlanırken karar verilmez.
  if (typeof document === 'undefined') return true;
  supported ??= Boolean(document.createElement('canvas').getContext('webgl2'));
  return supported;
}

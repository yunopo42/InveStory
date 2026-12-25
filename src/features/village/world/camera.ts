/**
 * Kameranın matematiği. Kamera hep aynı yönden bakar; yalnızca baktığı nokta ve yakınlık değişir.
 *
 * Zemin noktaları (x, y): +x ekranda sağ öne, +y sağ arkaya gider. `z` yüksekliktir.
 */
export interface GroundPoint {
  x: number;
  y: number;
  z?: number;
}

export interface View {
  /** Ekranın ortasındaki zemin noktası. */
  x: number;
  y: number;
  /** Bir zemin biriminin piksel karşılığı. */
  zoom: number;
}

export interface ScreenPoint {
  left: number;
  top: number;
}

export interface Size {
  width: number;
  height: number;
}

const HALF_ROOT = Math.SQRT1_2;
/** Bakış açısı yüzünden zemindeki derinlik yarıya iner, yükseklik biraz kısalır. */
const DEPTH = 0.5;
const HEIGHT = Math.sqrt(3) / 2;

/** Kameranın gezebildiği alan, ekran yönlerinde (sağ, derinlik): bulutların altındaki adalara kadar. */
const BOUNDS = { right: 14, near: -20, far: 17 };
const MAX_ZOOM = 120;
/** En uzak görünüm: haritanın tamamı, genişliği ve ekrandaki yüksekliği. */
const WORLD_WIDTH = 28;
const WORLD_HEIGHT = 25;
/** Açılışta geniş ekranda köyün kapladığı yükseklik. */
const START_HEIGHT = 11;
/** Açılışta ekrana sığan genişlik. */
const START_WIDTH = 8.5;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function project(point: GroundPoint, view: View, size: Size): ScreenPoint {
  'worklet';
  const dx = point.x - view.x;
  const dy = point.y - view.y;
  return {
    left: size.width / 2 + view.zoom * (dx + dy) * HALF_ROOT,
    top: size.height / 2 - view.zoom * ((dy - dx) * HALF_ROOT * DEPTH + (point.z ?? 0) * HEIGHT),
  };
}

/** Ekranda sürüklenen mesafenin zemindeki karşılığı. */
function groundShift(left: number, top: number, zoom: number): GroundPoint {
  const right = left / zoom;
  const depth = -top / (zoom * DEPTH);
  return { x: (right - depth) * HALF_ROOT, y: (right + depth) * HALF_ROOT };
}

export function unproject(point: ScreenPoint, view: View, size: Size): GroundPoint {
  const shift = groundShift(point.left - size.width / 2, point.top - size.height / 2, view.zoom);
  return { x: view.x + shift.x, y: view.y + shift.y };
}

export function zoomLimits(size: Size): { min: number; max: number } {
  return { min: Math.min(size.width / WORLD_WIDTH, size.height / WORLD_HEIGHT), max: MAX_ZOOM };
}

export function clampView(view: View, size: Size): View {
  const { min, max } = zoomLimits(size);
  const right = clamp((view.x + view.y) * HALF_ROOT, -BOUNDS.right, BOUNDS.right);
  const depth = clamp((view.y - view.x) * HALF_ROOT, BOUNDS.near, BOUNDS.far);
  return {
    x: (right - depth) * HALF_ROOT,
    y: (right + depth) * HALF_ROOT,
    zoom: clamp(view.zoom, min, max),
  };
}

export function startView(size: Size): View {
  // Kale ortada; arkasındaki ejderha da görünsün diye biraz geriye bakılır.
  const zoom = Math.max(
    zoomLimits(size).min,
    Math.min(size.width / START_WIDTH, size.height / START_HEIGHT)
  );
  return clampView({ x: -0.7, y: 0.7, zoom }, size);
}

export function pan(view: View, left: number, top: number, size: Size): View {
  const shift = groundShift(left, top, view.zoom);
  return clampView({ ...view, x: view.x - shift.x, y: view.y - shift.y }, size);
}

/** Parmakların ya da imlecin altındaki nokta yerinde kalarak yakınlaşır. */
export function zoomAt(view: View, factor: number, focus: ScreenPoint, size: Size): View {
  const { min, max } = zoomLimits(size);
  const zoom = clamp(view.zoom * factor, min, max);
  const before = unproject(focus, view, size);
  const after = unproject(focus, { ...view, zoom }, size);
  return clampView({ x: view.x + before.x - after.x, y: view.y + before.y - after.y, zoom }, size);
}

/** Noktayı ekranın ortasının `lift` piksel üstüne getirir (altta açılan kart için). */
export function focusOn(point: GroundPoint, zoom: number, lift: number, size: Size): View {
  const shift = groundShift(0, lift, zoom);
  return clampView({ x: point.x + shift.x, y: point.y + shift.y, zoom }, size);
}

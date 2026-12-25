import type { ComponentRef, RefObject } from 'react';
import type { View } from 'react-native';

import type { CameraRig } from './camera-rig';

/** Fare tekerleği ve tarayıcıya özgü davranışlar yalnızca webde var. */
export function useBrowserInput(_area: RefObject<ComponentRef<typeof View> | null>, _rig: CameraRig): void {}

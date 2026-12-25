import { useEffect, type ComponentRef, type RefObject } from 'react';
import type { View } from 'react-native';

import type { CameraRig } from './camera-rig';

/** Fare tekerleği ve dokunmatik yüzeyde iki parmakla yakınlaşma. */
export function useBrowserInput(area: RefObject<ComponentRef<typeof View> | null>, rig: CameraRig): void {
  useEffect(() => {
    const element = area.current as unknown as HTMLElement | null;
    if (!element) return;
    const onWheel = (event: WheelEvent) => {
      event.preventDefault();
      const box = element.getBoundingClientRect();
      const speed = event.ctrlKey ? 0.01 : 0.0015;
      rig.zoom(Math.exp(-event.deltaY * speed), {
        left: event.clientX - box.left,
        top: event.clientY - box.top,
      });
    };
    // Klavyeyle ekran dışındaki bir etikete gelince tarayıcı katmanı kaydırıp hizayı bozar.
    const onScroll = ({ target }: Event) => (target as HTMLElement).scrollTo(0, 0);
    element.addEventListener('wheel', onWheel, { passive: false });
    element.addEventListener('scroll', onScroll, true);
    return () => {
      element.removeEventListener('wheel', onWheel);
      element.removeEventListener('scroll', onScroll, true);
    };
  }, [area, rig]);
}

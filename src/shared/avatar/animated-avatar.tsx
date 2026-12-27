import { AVATAR_RATIO, avatarSheet, type Avatar } from '@/assets/images/avatars/manifest';
import { FrameLoop } from '@/shared/ui/frame-loop';

const { frames: count, columns, rows } = avatarSheet;

interface AnimatedAvatarProps {
  avatar: Avatar;
  /** 4'ün katı olmalı, yoksa kareler birbirine taşar. */
  height: number;
}

/** Hareket eden karakter. */
export function AnimatedAvatar({ avatar, height }: AnimatedAvatarProps) {
  return (
    <FrameLoop
      source={avatar.sheet}
      frames={{ count, columns, rows, duration: avatar.duration }}
      width={height * AVATAR_RATIO}
      height={height}
    />
  );
}

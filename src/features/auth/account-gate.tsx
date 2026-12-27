import type { ReactNode } from 'react';

import { useAccount } from '@/shared/account/account-provider';

import { WelcomeScreen } from './welcome-screen';

/** Kimin köyünün açılacağı belli olana kadar giriş ekranını gösterir. */
export function AccountGate({ children }: { children: ReactNode }) {
  return useAccount().stage === 'ready' ? children : <WelcomeScreen />;
}

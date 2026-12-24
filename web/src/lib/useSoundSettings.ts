import { useSyncExternalStore } from 'react';
import { getSoundSettings, subscribeSound } from '@/lib/sound';

/** Reactive view of the persisted sound settings. Off by default. */
export function useSoundSettings() {
  return useSyncExternalStore(subscribeSound, getSoundSettings, getSoundSettings);
}

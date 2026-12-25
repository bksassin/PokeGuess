import { useEffect, useRef } from 'react';

interface Watcher { onclose: (() => void) | null; destroy: () => void }
declare global { interface Window { CloseWatcher?: new () => Watcher } }

/**
 * While something is open, the phone's Back button closes it instead of leaving the game.
 * What opened last closes first, enlarged cards included. Browsers without it keep their own Back.
 * A new `step` counts as something new to close.
 */
export function useBack(open: boolean, close: () => void, step: unknown = 0) {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open || !window.CloseWatcher) return;
    const watcher = new window.CloseWatcher();
    watcher.onclose = () => latest.current();
    return () => watcher.destroy();
  }, [open, step]);
}

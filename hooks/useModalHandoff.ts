import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';

/** Comfortably past iOS's slide/fade dismissal, so the fallback never races it. */
export const MODAL_HANDOFF_FALLBACK_MS = 1000;

/**
 * Opens the next RN <Modal> only once the previous one has finished closing.
 *
 * iOS presents every RN <Modal> on a screen from the same view controller and
 * refuses to present while another is still animating out. React then believes
 * the new modal is up while iOS never showed it, and a transparent modal can be
 * left stranded over the screen eating every tap. Close the current modal,
 * `queue` the next, and pass `onDismiss` to the closing modal — the queued one
 * opens from there. Android stacks dialogs fine and never fires onDismiss, so
 * it opens straight away; the timer covers a dismiss event that never arrives.
 *
 * `open` must be stable (wrap it in useCallback).
 */
export function useModalHandoff<T extends string>(open: (modal: T) => void) {
  const [pending, setPending] = useState<T | null>(null);

  const release = useCallback(
    (modal: T) => {
      setPending(null);
      open(modal);
    },
    [open],
  );

  const queue = useCallback(
    (modal: T) => {
      if (Platform.OS === 'android') {
        open(modal);
        return;
      }
      setPending(modal);
    },
    [open],
  );

  const onDismiss = useCallback(() => {
    if (pending !== null) release(pending);
  }, [pending, release]);

  useEffect(() => {
    if (pending === null) return;
    const timer = setTimeout(() => release(pending), MODAL_HANDOFF_FALLBACK_MS);
    return () => clearTimeout(timer);
  }, [pending, release]);

  return { onDismiss, queue };
}

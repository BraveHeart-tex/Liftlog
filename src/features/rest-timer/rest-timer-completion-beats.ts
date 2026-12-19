/**
 * Visual partners of the foreground completion haptics: `pulse` lands with the
 * warning haptic and sound at 0 ms, `dim` with each heavy impact after it.
 */
export type RestTimerCompletionBeat = 'pulse' | 'dim';

type RestTimerCompletionBeatListener = (beat: RestTimerCompletionBeat) => void;

const listeners = new Set<RestTimerCompletionBeatListener>();

export function emitRestTimerCompletionBeat(beat: RestTimerCompletionBeat) {
  listeners.forEach(listener => listener(beat));
}

export function subscribeToRestTimerCompletionBeats(
  listener: RestTimerCompletionBeatListener
) {
  listeners.add(listener);

  return () => {
    listeners.delete(listener);
  };
}

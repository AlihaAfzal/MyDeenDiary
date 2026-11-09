import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef } from 'react';

const PAGE_TURN = require('../../assets/sounds/page-turn.wav');
// Two players take turns: rewinding one that is still playing (quick swipes) can drop the next sound.
const POOL = 2;

/**
 * Returns a function that plays the page-turn sound, or does nothing when `enabled` is off.
 * The sound mixes with other audio (music keeps playing) and stays quiet in silent mode.
 *
 * The native players are only created when the sound is on, and a moment after the reader appears, so
 * setting them up never delays opening a page (they used to be built on every open, even with sound off).
 */
export function usePageSound(enabled: boolean): () => void {
  const players = useRef<AudioPlayer[]>([]);
  const next = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    let pool: AudioPlayer[] = [];
    const timer = setTimeout(() => {
      setAudioModeAsync({ playsInSilentMode: false, interruptionMode: 'mixWithOthers' }).catch(() => {});
      pool = Array.from({ length: POOL }, () => createAudioPlayer(PAGE_TURN));
      players.current = pool;
    }, 800);
    return () => {
      clearTimeout(timer);
      players.current = [];
      pool.forEach((p) => {
        try {
          p.remove();
        } catch {
          // Already released.
        }
      });
    };
  }, [enabled]);

  return useCallback(() => {
    const pool = players.current;
    if (pool.length === 0) return;
    const player = pool[next.current % pool.length];
    next.current += 1;
    // Rewind first, then play once the seek has landed (playing straight after seekTo can be ignored).
    player
      .seekTo(0)
      .then(() => player.play())
      .catch(() => {
        // A sound that fails to play should never interrupt reading.
      });
  }, []);
}

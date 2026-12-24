import { createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import type { Preferences } from './preferences';
import type { Update } from './precinct';

// Static require paths let Metro bundle each asset. Gains are ceilings at 100%.
const cues = {
  tick: { source: require('../../assets/audio/ui/button-click.wav'), gain: 0.06 },
  header: { source: require('../../assets/audio/ui/header-click.wav'), gain: 0.04 },
  exit: { source: require('../../assets/audio/ui/exit-click.wav'), gain: 0.055 },
  file: { source: require('../../assets/audio/ui/open-file.wav'), gain: 0.09 },
  watch: { source: require('../../assets/audio/ui/pin-watchlist.wav'), gain: 0.1 },
  bean: { source: require('../../assets/audio/hq/bean-pop.wav'), gain: 0.32 },
  radio: { source: require('../../assets/audio/hq/hotline-radio.wav'), gain: 0.54 },
  reply: { source: require('../../assets/audio/hq/bean-reply.wav'), gain: 0.25 },
  clue: { source: require('../../assets/audio/cases/new-clue.wav'), gain: 0.44 },
  return: { source: require('../../assets/audio/cases/jailbreak.wav'), gain: 0.52 },
  lock: { source: require('../../assets/audio/cases/containment-lock.wav'), gain: 0.76 },
  start: { source: require('../../assets/audio/missions/start-resume.wav'), gain: 0.48 },
  pause: { source: require('../../assets/audio/missions/pause-stop.wav'), gain: 0.42 },
  worked: { source: require('../../assets/audio/missions/success.wav'), gain: 0.46 },
  promotion: { source: require('../../assets/audio/rewards/rank-up.wav'), gain: 0.42 },
  badge: { source: require('../../assets/audio/rewards/badge-earned.wav'), gain: 0.4 },
};
const loops = {
  Stakeout: { source: require('../../assets/audio/music/stakeout.wav'), gain: 0.34 },
  Lamplight: { source: require('../../assets/audio/music/lamplight.wav'), gain: 0.26 },
};
export type Track = 'Off' | keyof typeof loops;

// A report can affect multiple characters. Play just one cue for the receipt.
export function progressCue(updates: Update[]) {
  if (updates.some((u) => u.event === 'jailbreak')) return 'return';
  if (updates.some((u) => u.event === 'rank_up')) return 'promotion';
  if (updates.some((u) => u.event === 'closed')) return 'badge';
  if (updates.some((u) => u.event === 'contained')) return 'lock';
}

// A track begins only after a deliberate choice. Effects are loaded lazily and
// shared for the session so rapidly tapping Bean cannot stack copies of a sound.
export function usePrecinctAudio({ effects, musicVolume }: Preferences) {
  const players = useRef(new Map<keyof typeof cues, AudioPlayer>());
  const [track, select] = useState<Track>('Off');
  const radio = useRef<AudioPlayer | null>(null);
  // A pending request may finish after the user muted effects.
  const cueCount = useRef(0);
  const quietUntil = useRef(0);
  const lastReply = useRef(0);
  const currentCue = useRef<AudioPlayer | null>(null);
  const currentEffects = useRef(effects);
  useEffect(() => {
    currentEffects.current = effects;
    players.current.forEach((player, name) => {
      player.volume = cues[name].gain * effects / 100;
      if (!effects) player.pause();
    });
  }, [effects]);
  const cue = useCallback(
    (name: keyof typeof cues, volume = currentEffects.current) => {
      cueCount.current++;
      if (!volume || AppState.currentState !== 'active') return;
      const now = Date.now();
      const click = name === 'tick' || name === 'header' || name === 'exit';
      if ((click || name === 'bean') && now < quietUntil.current) return;
      if (name === 'reply') {
        if (now - lastReply.current < 8000) return;
        lastReply.current = now;
      }
      quietUntil.current = now + (click ? 110 : 420);
      try {
        let player = players.current.get(name);
        if (!player) {
          player = createAudioPlayer(cues[name].source);
          players.current.set(name, player);
        } else void player.seekTo(0).catch(() => {});
        currentCue.current?.pause();
        currentCue.current = player;
        player.volume = cues[name].gain * volume / 100;
        player.play();
      } catch {
        // Playback is optional. An unavailable output must never block a save.
      }
    },
    [],
  );
  useEffect(() => {
    const cache = players.current;
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') currentCue.current?.pause();
    });
    return () => {
      listener.remove();
      currentCue.current = null;
      cache.forEach((p) => p.remove());
      cache.clear();
      radio.current?.remove();
      radio.current = null;
    };
  }, []);
  useEffect(() => {
    const music = radio.current;
    if (!music || track === 'Off') return;
    music.volume = loops[track].gain * musicVolume / 100;
    const listener = AppState.addEventListener('change', (state) => {
      if (state !== 'active') music.pause();
      else music.play();
    });
    return () => listener.remove();
  }, [track, musicVolume]);
  function playTrack(next: Track) {
    if (next === track) return;
    radio.current?.remove();
    radio.current = null;
    select(next);
    if (next === 'Off') return;
    const music = createAudioPlayer(loops[next].source);
    radio.current = music;
    music.loop = true;
    music.volume = loops[next].gain * musicVolume / 100;
    music.play();
  }
  // Specific feedback (e.g. a radio chirp) replaces the default button click.
  function withClick(action: () => void) {
    const before = cueCount.current;
    action();
    if (before === cueCount.current) cue('tick');
  }
  return { cue, track, playTrack, withClick };
}

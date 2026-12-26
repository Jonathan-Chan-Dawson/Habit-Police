import { createAudioPlaylist, createAudioPlayer, type AudioPlayer } from 'expo-audio';
import { useCallback, useEffect, useRef } from 'react';
import { AppState } from 'react-native';
import type { Preferences } from './preferences';
import type { Mood, Update } from './precinct';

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
  alarm: { source: require('../../assets/audio/missions/timer-alarm.wav'), gain: 0.55 },
  pause: { source: require('../../assets/audio/missions/pause-stop.wav'), gain: 0.42 },
  worked: { source: require('../../assets/audio/missions/success.wav'), gain: 0.46 },
  promotion: { source: require('../../assets/audio/rewards/rank-up.wav'), gain: 0.42 },
  badge: { source: require('../../assets/audio/rewards/badge-earned.wav'), gain: 0.4 },
};
// Moods are deliberate selections. Give them a longer sound than a navigation tap.
const moodCues = [
  { ...cues.pause, gain: 0.36 },
  { ...cues.radio, gain: 0.42 },
  { ...cues.file, gain: 0.43 },
  { ...cues.watch, gain: 0.38 },
  { ...cues.bean, gain: 0.34 },
  { ...cues.worked, gain: 0.32 },
] as const;
type Cue = keyof typeof cues | Mood;
const soundFor = (name: Cue) => (typeof name === 'number' ? moodCues[name] : cues[name]);
const loops = {
  Footprints: { source: require('../../assets/audio/music/footprints.mp3'), gain: 0.34 },
  'Blue Hour': { source: require('../../assets/audio/music/bluehour.mp3'), gain: 0.34 },
  Pursuit: { source: require('../../assets/audio/music/pursuit.mp3'), gain: 0.34 },
  Stakeout: { source: require('../../assets/audio/music/stakeout.wav'), gain: 0.34 },
  Lamplight: { source: require('../../assets/audio/music/lamplight.wav'), gain: 0.26 },
};

// A report can affect multiple characters. Play just one cue for the receipt.
export function progressCue(updates: Update[]) {
  if (updates.some((u) => u.event === 'jailbreak')) return 'return';
  if (updates.some((u) => u.event === 'rank_up')) return 'promotion';
  if (updates.some((u) => u.event === 'closed')) return 'badge';
  if (updates.some((u) => u.event === 'contained')) return 'lock';
}

// The session starts with radio Off until the saved preferences have loaded.
export function usePrecinctAudio(
  { effects, musicVolume, radio }: Preferences,
  atEntrance: boolean,
) {
  const players = useRef(new Map<Cue, AudioPlayer>());
  const enabled = !atEntrance && radio !== 'Off' && musicVolume > 0;
  const playlist = useRef<ReturnType<typeof createAudioPlaylist> | null>(null);
  const radioLevel = useRef(0);
  const restore = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  // A pending request may finish after the user muted effects.
  const cueCount = useRef(0);
  const quietUntil = useRef(0);
  const lastReply = useRef(0);
  const currentCue = useRef<AudioPlayer | null>(null);
  const currentEffects = useRef(effects);
  useEffect(() => {
    currentEffects.current = effects;
    players.current.forEach((player, name) => {
      player.volume = (soundFor(name).gain * effects) / 100;
      if (!effects) player.pause();
    });
  }, [effects]);
  const cue = useCallback((name: Cue, volume = currentEffects.current) => {
    cueCount.current++;
    if (!volume || AppState.currentState !== 'active') return;
    const now = Date.now();
    const click = name === 'tick' || name === 'header' || name === 'exit';
    if ((click || name === 'bean') && now < quietUntil.current) return;
    if (name === 'reply') {
      if (now - lastReply.current < 8000) return;
      lastReply.current = now;
    }
    // A tap during the tail of a reward must not stop it. A new level
    // still takes priority, even when the previous sound is playing.
    const hold =
      name === 'badge' || name === 'alarm'
        ? 1100
        : name === 'promotion'
          ? 950
          : name === 'worked'
            ? 700
            : name === 'clue'
              ? 540
              : click
                ? 110
                : 420;
    quietUntil.current = now + hold;
    try {
      let player = players.current.get(name);
      if (!player) {
        player = createAudioPlayer(soundFor(name).source);
        players.current.set(name, player);
      } else void player.seekTo(0).catch(() => {});
      if (currentCue.current !== player) currentCue.current?.pause();
      currentCue.current = player;
      player.volume = (soundFor(name).gain * volume) / 100;
      player.play();
      // Duck only the current playlist, never restart it or override a change to mute.
      const music = playlist.current;
      if (
        music &&
        (name === 'alarm' ||
          name === 'return' ||
          name === 'promotion' ||
          name === 'lock' ||
          name === 'badge' ||
          name === 'clue')
      ) {
        clearTimeout(restore.current);
        music.volume = radioLevel.current * 0.38;
        restore.current = setTimeout(
          () => {
            if (playlist.current === music) music.volume = radioLevel.current;
          },
          Math.max(hold, 850),
        );
      }
    } catch {
      // Playback is optional. An unavailable output must never block a save.
    }
  }, []);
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
    };
  }, []);
  useEffect(() => {
    if (!enabled) return;
    // Choose an opener once per session. Keep the music flowing across tabs.
    const hour = new Date().getHours();
    const rotation = [loops.Footprints, loops.Pursuit, loops.Stakeout, loops['Blue Hour']];
    const first = hour < 6 || hour >= 19 ? 3 : hour < 12 ? 0 : hour < 16 ? 1 : 2;
    let music: ReturnType<typeof createAudioPlaylist>;
    try {
      music = createAudioPlaylist({
        sources:
          radio === 'Mix'
            ? rotation.map((_, i) => rotation[(i + first) % rotation.length].source)
            : [loops[radio].source],
        loop: 'all',
      });
    } catch {
      return;
    }
    playlist.current = music;
    music.volume = 0;
    // Web preloads the next element before our volume is set. Reapply it on every handoff.
    const transition = music.addListener('trackChanged', () => {
      music.volume = radioLevel.current;
    });
    const sync = () => {
      try {
        if (AppState.currentState === 'active') music.play();
        else music.pause();
      } catch {
        // Device audio may be unavailable. Keep gameplay usable.
      }
    };
    sync();
    // Direct web visits can block autoplay. Retry inside a trusted gesture, even
    // when the visitor starts by typing or tapping a silent navigation control.
    const page = typeof document === 'undefined' ? undefined : document;
    const unlock = (event: Event) => {
      if (!event.isTrusted || page?.defaultView?.navigator.userActivation?.isActive === false)
        return;
      if (AppState.currentState !== 'active') return;
      if (!music.playing) sync();
      detach();
    };
    function detach() {
      page?.removeEventListener('click', unlock, true);
      page?.removeEventListener('keydown', unlock, true);
    }
    page?.addEventListener('click', unlock, true);
    page?.addEventListener('keydown', unlock, true);
    const listener = AppState.addEventListener('change', sync);
    return () => {
      listener.remove();
      detach();
      transition.remove();
      clearTimeout(restore.current);
      playlist.current = null;
      music.destroy();
    };
  }, [enabled, radio]);
  // Volume changes should never restart the track.
  useEffect(() => {
    if (!enabled || !playlist.current) return;
    const gain = radio === 'Mix' ? 0.34 : loops[radio].gain;
    radioLevel.current = (gain * musicVolume) / 100;
    playlist.current.volume = radioLevel.current;
  }, [enabled, radio, musicVolume]);
  // Specific feedback (e.g. a radio chirp) replaces the default button click.
  function withClick(action: () => void) {
    const before = cueCount.current;
    action();
    if (before === cueCount.current) cue('tick');
  }
  const stopAlarmSound = useCallback(() => {
    players.current.get('alarm')?.pause();
  }, []);
  return { cue, withClick, stopAlarmSound };
}

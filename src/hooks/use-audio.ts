
'use client';

import { useState, useEffect, useCallback, useRef } from 'react';

const SOUND_URLS = {
    correct: '/sounds/correct_answer.mp3',
    incorrect: '/sounds/no_sound.mp3',
    restart: '/sounds/playagain.mp3',
    background1: '/sounds/background1.mp3',
    background2: '/sounds/background2.mp3',
    background3: '/sounds/background3.mp3',
    background4: '/sounds/background4.mp3',
    background5: '/sounds/background5.mp3',
    landing1: '/sounds/landing1.mp3',
};

const DEFAULT_GAME_TRACKS = ['background1', 'background2', 'background3', 'background4', 'background5'];

type AudioMap = {
  [key: string]: HTMLAudioElement;
};

interface UseAudioReturn {
  play: (key: string) => void;
  playBackgroundMusic: (tracks?: string[]) => void;
  stopBackgroundMusic: () => void;
  toggleMute: () => void;
  isMuted: boolean;
}

// Store a single instance of the audio hook's state globally to prevent multiple audio contexts.
let globalAudioState: {
  audioElements: AudioMap;
  isMuted: boolean;
  playlist: string[];
  currentTrackIndex: number;
  isPlayingBg: boolean;
} | null = null;


const useAudio = (): UseAudioReturn => {
  // Initialize global state only once
  if (!globalAudioState && typeof window !== 'undefined') {
    const elements: AudioMap = {};
    Object.keys(SOUND_URLS).forEach(key => {
        elements[key] = new Audio(SOUND_URLS[key as keyof typeof SOUND_URLS]);
        elements[key].preload = 'auto';
    });

    globalAudioState = {
      audioElements: elements,
      isMuted: false,
      playlist: [],
      currentTrackIndex: 0,
      isPlayingBg: false,
    };
  }

  const audioState = useRef(globalAudioState);
  const [, forceRender] = useState({});

  const playNextTrack = useCallback(() => {
    if (!audioState.current || !audioState.current.isPlayingBg || audioState.current.playlist.length === 0) return;

    audioState.current.currentTrackIndex = (audioState.current.currentTrackIndex + 1) % audioState.current.playlist.length;
    const nextTrackKey = audioState.current.playlist[audioState.current.currentTrackIndex];
    const nextAudio = audioState.current.audioElements[nextTrackKey];

    if (nextAudio) {
      nextAudio.volume = 0.5; // BG music volume
      nextAudio.muted = audioState.current.isMuted;
      nextAudio.play().catch(error => console.error(`Error playing sound ${nextTrackKey}:`, error));
    }
  }, []);
  
  // Setup event listeners only once
  useEffect(() => {
    if (!audioState.current) return;
    const elements = Object.values(audioState.current.audioElements);
    
    elements.forEach(audio => {
      audio.addEventListener('ended', playNextTrack);
    });

    return () => {
      elements.forEach(audio => {
        audio.removeEventListener('ended', playNextTrack);
      });
    };
  }, [playNextTrack]);


  const toggleMute = useCallback(() => {
    if (!audioState.current) return;
    const newMutedState = !audioState.current.isMuted;
    audioState.current.isMuted = newMutedState;
    Object.values(audioState.current.audioElements).forEach(audio => {
      audio.muted = newMutedState;
    });
    forceRender({}); // Re-render component to reflect mute state change
  }, []);

  const play = useCallback((key: string) => {
    if (!audioState.current) return;
    const audio = audioState.current.audioElements[key];
    if (audio) {
      audio.volume = 1; // SFX at full volume
      audio.muted = audioState.current.isMuted;
      audio.currentTime = 0;
      audio.play().catch(error => console.error(`Error playing sound ${key}:`, error));
    }
  }, []);
  
  const stopBackgroundMusic = useCallback(() => {
    if (!audioState.current || !audioState.current.isPlayingBg) return;

    audioState.current.isPlayingBg = false;
    const currentTrackKey = audioState.current.playlist[audioState.current.currentTrackIndex];
    const audio = audioState.current.audioElements[currentTrackKey];
    
    if (audio) {
        audio.pause();
        audio.currentTime = 0;
    }
    audioState.current.playlist = [];
  }, []);

  const playBackgroundMusic = useCallback((tracks: string[] = DEFAULT_GAME_TRACKS) => {
    if (!audioState.current || tracks.length === 0) return;

    // If music is already playing, stop it before starting a new playlist
    if (audioState.current.isPlayingBg) {
        stopBackgroundMusic();
    }

    audioState.current.isPlayingBg = true;
    audioState.current.playlist = tracks;
    audioState.current.currentTrackIndex = 0;
    
    const initialTrackKey = tracks[0];
    const audio = audioState.current.audioElements[initialTrackKey];

    if (audio) {
        audio.volume = 0.5; // BG music volume
        audio.muted = audioState.current.isMuted;
        audio.currentTime = 0;
        audio.play().catch(error => console.error(`Error playing sound ${initialTrackKey}:`, error));
    }
  }, [stopBackgroundMusic]);


  return { 
    play, 
    playBackgroundMusic, 
    stopBackgroundMusic, 
    toggleMute, 
    isMuted: audioState.current?.isMuted ?? false 
  };
};

export default useAudio;

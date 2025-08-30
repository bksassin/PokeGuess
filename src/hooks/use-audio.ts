
'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';

const SOUND_URLS = {
    // background: '/sounds/background-music.mp3',
    // click: '/sounds/click.wav',
    correct: '/sounds/correct_answer.mp3',
    incorrect: '/sounds/no_sound.mp3',
    // gameOver: '/sounds/game-over.wav',
    restart: '/sounds/playagain.mp3',
};


type AudioMap = {
  [key: string]: HTMLAudioElement;
};

interface UseAudioReturn {
  play: (key: string) => void;
  pause: (key: string) => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  isMuted: boolean;
  volume: number;
}

const useAudio = (): UseAudioReturn => {
  const [audioElements] = useState<AudioMap>(() => {
    if (typeof window === 'undefined') {
      return {};
    }
    const elements: AudioMap = {};
    Object.keys(SOUND_URLS).forEach(key => {
      elements[key] = new Audio(SOUND_URLS[key as keyof typeof SOUND_URLS]);
      elements[key].preload = 'auto';
    });
    return elements;
  });

  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolumeState] = useState(1);

  const setVolume = useCallback((vol: number) => {
    const newVolume = Math.max(0, Math.min(1, vol));
    setVolumeState(newVolume);
    Object.values(audioElements).forEach(audio => {
      audio.volume = newVolume;
    });
  }, [audioElements]);

  const toggleMute = useCallback(() => {
    setIsMuted(prevMuted => {
      const newMuted = !prevMuted;
      Object.values(audioElements).forEach(audio => {
        audio.muted = newMuted;
      });
      return newMuted;
    });
  }, [audioElements]);
  
  const play = useCallback((key: string) => {
    const audio = audioElements[key];
    if (audio) {
      audio.currentTime = 0;
      audio.play().catch(error => console.error(`Error playing sound ${key}:`, error));
    }
  }, [audioElements]);

  const pause = useCallback((key: string) => {
    const audio = audioElements[key];
    if (audio) {
      audio.pause();
    }
  }, [audioElements]);

  useEffect(() => {
    // Set initial volume and muted state
    Object.values(audioElements).forEach(audio => {
      audio.volume = volume;
      audio.muted = isMuted;
    });
  }, [audioElements, volume, isMuted]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      Object.values(audioElements).forEach(audio => {
        audio.pause();
        audio.src = '';
      });
    };
  }, [audioElements]);

  return { play, pause, setVolume, toggleMute, isMuted, volume };
};

export default useAudio;

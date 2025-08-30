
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
};

const BACKGROUND_KEYS = ['background1', 'background2', 'background3', 'background4', 'background5'];

type AudioMap = {
  [key: string]: HTMLAudioElement;
};

interface UseAudioReturn {
  play: (key: string) => void;
  playBackgroundMusic: () => void;
  stopBackgroundMusic: () => void;
  toggleMute: () => void;
  isMuted: boolean;
  volume: number;
}

const useAudio = (): UseAudioReturn => {
  const [audioElements, setAudioElements] = useState<AudioMap>({});
  const [isMuted, setIsMuted] = useState(false);
  const [volume, setVolumeState] = useState(0.5); // Start with a lower volume for background music
  const currentTrackIndex = useRef(0);
  const isPlayingBg = useRef(false);

  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const elements: AudioMap = {};
    Object.keys(SOUND_URLS).forEach(key => {
      elements[key] = new Audio(SOUND_URLS[key as keyof typeof SOUND_URLS]);
      elements[key].preload = 'auto';
      elements[key].volume = key.startsWith('background') ? volume : 1; // SFX at full volume
    });

    const playNextTrack = () => {
        if (!isPlayingBg.current) return;
        currentTrackIndex.current = (currentTrackIndex.current + 1) % BACKGROUND_KEYS.length;
        const nextTrackKey = BACKGROUND_KEYS[currentTrackIndex.current];
        const nextAudio = elements[nextTrackKey];
        if (nextAudio) {
            nextAudio.play().catch(error => console.error(`Error playing sound ${nextTrackKey}:`, error));
        }
    };
    
    BACKGROUND_KEYS.forEach(key => {
        const audio = elements[key];
        if (audio) {
            audio.addEventListener('ended', playNextTrack);
        }
    });

    setAudioElements(elements);

    return () => {
      Object.values(elements).forEach(audio => {
        audio.pause();
        audio.src = '';
      });
       BACKGROUND_KEYS.forEach(key => {
        const audio = elements[key];
        if (audio) {
            audio.removeEventListener('ended', playNextTrack);
        }
    });
    };
  }, []); // Empty dependency array ensures this runs once on mount

  const setAudioProperties = useCallback((audio: HTMLAudioElement, isBg: boolean) => {
      audio.muted = isMuted;
      audio.volume = isBg ? volume : 1;
  }, [isMuted, volume]);

  useEffect(() => {
    Object.entries(audioElements).forEach(([key, audio]) => {
      setAudioProperties(audio, key.startsWith('background'));
    });
  }, [isMuted, volume, audioElements, setAudioProperties]);


  const toggleMute = useCallback(() => {
    setIsMuted(prevMuted => !prevMuted);
  }, []);
  
  const play = useCallback((key: string) => {
    const audio = audioElements[key];
    if (audio) {
      setAudioProperties(audio, false);
      audio.currentTime = 0;
      audio.play().catch(error => console.error(`Error playing sound ${key}:`, error));
    }
  }, [audioElements, setAudioProperties]);

  const playBackgroundMusic = useCallback(() => {
    if (isPlayingBg.current || !Object.keys(audioElements).length) return;
    
    isPlayingBg.current = true;
    const initialTrackKey = BACKGROUND_KEYS[currentTrackIndex.current];
    const audio = audioElements[initialTrackKey];

    if (audio) {
      setAudioProperties(audio, true);
      audio.play().catch(error => console.error(`Error playing sound ${initialTrackKey}:`, error));
    }
  }, [audioElements, setAudioProperties]);

  const stopBackgroundMusic = useCallback(() => {
    isPlayingBg.current = false;
    BACKGROUND_KEYS.forEach(key => {
        const audio = audioElements[key];
        if (audio) {
            audio.pause();
            audio.currentTime = 0;
        }
    });
  }, [audioElements]);


  return { play, playBackgroundMusic, stopBackgroundMusic, toggleMute, isMuted, volume };
};

export default useAudio;

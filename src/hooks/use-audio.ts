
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

const useAudio = (): UseAudioReturn => {
  const audioElements = useRef<AudioMap>({});
  const [isMuted, setIsMuted] = useState(false);
  const [volume] = useState(0.5); // Start with a lower volume for background music
  
  const playlist = useRef<string[]>([]);
  const currentTrackIndex = useRef(0);
  const isPlayingBg = useRef(false);

  // Function to play the next track in the current playlist
  const playNextTrack = useCallback(() => {
      if (!isPlayingBg.current || playlist.current.length === 0) return;
      
      currentTrackIndex.current = (currentTrackIndex.current + 1) % playlist.current.length;
      const nextTrackKey = playlist.current[currentTrackIndex.current];
      const nextAudio = audioElements.current[nextTrackKey];

      if (nextAudio) {
          nextAudio.volume = volume;
          nextAudio.muted = isMuted;
          nextAudio.play().catch(error => console.error(`Error playing sound ${nextTrackKey}:`, error));
      }
  }, [isMuted, volume]);

  // Setup audio elements and event listeners
  useEffect(() => {
    if (typeof window === 'undefined') {
      return;
    }

    const elements: AudioMap = {};
    Object.keys(SOUND_URLS).forEach(key => {
      elements[key] = new Audio(SOUND_URLS[key as keyof typeof SOUND_URLS]);
      elements[key].preload = 'auto';
      elements[key].addEventListener('ended', playNextTrack);
    });

    audioElements.current = elements;

    return () => {
      Object.values(elements).forEach(audio => {
        audio.pause();
        audio.removeEventListener('ended', playNextTrack);
        audio.src = '';
      });
    };
  }, [playNextTrack]);

  // Effect to handle muting/unmuting of all tracks
  useEffect(() => {
    Object.values(audioElements.current).forEach(audio => {
      audio.muted = isMuted;
    });
  }, [isMuted]);


  const toggleMute = useCallback(() => {
    setIsMuted(prevMuted => !prevMuted);
  }, []);
  
  const play = useCallback((key: string) => {
    const audio = audioElements.current[key];
    if (audio) {
      audio.volume = 1; // SFX at full volume
      audio.muted = isMuted;
      audio.currentTime = 0;
      audio.play().catch(error => console.error(`Error playing sound ${key}:`, error));
    }
  }, [isMuted]);

  const playBackgroundMusic = useCallback((tracks: string[] = DEFAULT_GAME_TRACKS) => {
    if (isPlayingBg.current || !Object.keys(audioElements.current).length || tracks.length === 0) return;
    
    // Stop any currently playing music
    Object.values(audioElements.current).forEach(audio => audio.pause());

    isPlayingBg.current = true;
    playlist.current = tracks;
    currentTrackIndex.current = 0;

    const initialTrackKey = playlist.current[0];
    const audio = audioElements.current[initialTrackKey];

    if (audio) {
      audio.volume = volume;
      audio.muted = isMuted;
      audio.currentTime = 0;
      audio.play().catch(error => console.error(`Error playing sound ${initialTrackKey}:`, error));
    }
  }, [isMuted, volume]);

  const stopBackgroundMusic = useCallback(() => {
    isPlayingBg.current = false;
    playlist.current = [];
    Object.values(audioElements.current).forEach(audio => {
        if (!audio.src.includes('correct') && !audio.src.includes('incorrect') && !audio.src.includes('restart')) {
             audio.pause();
             audio.currentTime = 0;
        }
    });
  }, []);


  return { play, playBackgroundMusic, stopBackgroundMusic, toggleMute, isMuted };
};

export default useAudio;

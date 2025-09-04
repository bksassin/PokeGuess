
'use client';

import React, { useState, useEffect, useCallback, useRef, createContext, useContext, ReactNode } from 'react';

// Define the URLs for all audio assets in the application.
const SOUND_URLS = {
    correct: '/sounds/correct_answer.mp3',
    incorrect: '/sounds/no_sound.mp3',
    restart: '/sounds/playagain.mp3',
    background1: '/sounds/background1.mp3',
   /* background2: '/sounds/background2.mp3',
    background3: '/sounds/background3.mp3',
    background4: '/sounds/background4.mp3',
    background5: '/sounds/background5.mp3', */
    landing1: '/sounds/landing1.mp3',
};

// Default playlist for the main game screen.
const DEFAULT_GAME_TRACKS = ['background1'];

// Type definitions for clarity and type safety.
type AudioKeys = keyof typeof SOUND_URLS;
type AudioMap = Record<AudioKeys, HTMLAudioElement>;

interface AudioContextType {
  play: (key: AudioKeys) => void;
  playBackgroundMusic: (tracks?: AudioKeys[]) => void;
  stopBackgroundMusic: () => void;
  toggleMute: () => void;
  isMuted: boolean;
}

// Create the React Context for the audio system.
const AudioContext = createContext<AudioContextType | undefined>(undefined);

// The provider component that will wrap the application.
export const AudioProvider = ({ children }: { children: ReactNode }) => {
  // useRef is used to store the audio elements and state to avoid re-creation on re-renders.
  const audioRef = useRef<{
    elements: AudioMap;
    playlist: AudioKeys[];
    currentTrackIndex: number;
    isPlayingBg: boolean;
    bgPausedManually: boolean; // Tracks if the user paused vs. browser paused
  } | null>(null);

  const [isMuted, setIsMuted] = useState(false);

  // This function advances the playlist to the next track.
  const playNextTrack = useCallback(() => {
    if (!audioRef.current || !audioRef.current.isPlayingBg || audioRef.current.playlist.length === 0) return;

    // Move to the next track, or loop back to the start.
    const newIndex = (audioRef.current.currentTrackIndex + 1) % audioRef.current.playlist.length;
    audioRef.current.currentTrackIndex = newIndex;
    
    const nextTrackKey = audioRef.current.playlist[newIndex];
    const nextAudio = audioRef.current.elements[nextTrackKey];

    if (nextAudio) {
      nextAudio.play().catch(error => console.error(`Error playing sound ${nextTrackKey}:`, error));
    }
  }, []);

  // Initialize audio elements and event listeners only once when the component mounts.
  useEffect(() => {
    // Prevent initialization on the server.
    if (typeof window === 'undefined') return;

    const elements = {} as AudioMap;
    const allKeys = Object.keys(SOUND_URLS) as AudioKeys[];

    allKeys.forEach(key => {
        elements[key] = new Audio(SOUND_URLS[key]);
        elements[key].preload = 'auto';
        elements[key].addEventListener('ended', playNextTrack);
        // Set default volumes
        if (key.startsWith('background') || key.startsWith('landing')) {
            elements[key].volume = 0.5; // Quieter for background music
        } else {
            elements[key].volume = 1.0; // Louder for sound effects
        }
    });

    audioRef.current = {
      elements,
      playlist: [],
      currentTrackIndex: 0,
      isPlayingBg: false,
      bgPausedManually: false,
    };
    
    const handleVisibilityChange = () => {
        if (!audioRef.current || !audioRef.current.isPlayingBg) return;

        const currentTrackKey = audioRef.current.playlist[audioRef.current.currentTrackIndex];
        if (!currentTrackKey) return;

        const audio = audioRef.current.elements[currentTrackKey];

        if (document.hidden) {
            // Tab is not visible, pause music
            if (!audio.paused) {
                audio.pause();
                audioRef.current.bgPausedManually = false;
            }
        } else {
            // Tab is visible, resume music if it wasn't paused by the user
            if (audio.paused && !audioRef.current.bgPausedManually) {
                 audio.play().catch(e => console.error("Error resuming audio:", e));
            }
        }
    }
    
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Cleanup function to remove event listeners when the app is closed.
    return () => {
      allKeys.forEach(key => {
        const audio = elements[key];
        if (audio) {
          audio.removeEventListener('ended', playNextTrack);
        }
      });
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [playNextTrack]);

  // Toggles the mute state for all audio elements.
  const toggleMute = useCallback(() => {
    setIsMuted(prevMuted => {
      const newMutedState = !prevMuted;
      if (audioRef.current) {
        Object.values(audioRef.current.elements).forEach(audio => {
          audio.muted = newMutedState;
        });
      }
      return newMutedState;
    });
  }, []);

  // Plays a single sound effect.
  const play = useCallback((key: AudioKeys) => {
    const audio = audioRef.current?.elements[key];
    if (audio) {
      audio.muted = isMuted;
      audio.currentTime = 0;
      audio.play().catch(error => console.error(`Error playing sound ${key}:`, error));
    }
  }, [isMuted]);

  // Stops all currently playing background music and resets the playlist.
  const stopBackgroundMusic = useCallback(() => {
    if (!audioRef.current || !audioRef.current.isPlayingBg) return;

    audioRef.current.isPlayingBg = false;
    audioRef.current.bgPausedManually = true; // User action
    const currentTrackKey = audioRef.current.playlist[audioRef.current.currentTrackIndex];
    if (currentTrackKey) {
        const audio = audioRef.current.elements[currentTrackKey];
        if (audio) {
            audio.pause();
            audio.currentTime = 0;
        }
    }
    audioRef.current.playlist = [];
  }, []);

  // Starts playing a new background music playlist.
  const playBackgroundMusic = useCallback((tracks: AudioKeys[] = DEFAULT_GAME_TRACKS) => {
    if (!audioRef.current || tracks.length === 0) return;

    // CRITICAL FIX: Stop any previously playing music before starting a new playlist.
    stopBackgroundMusic();

    audioRef.current.isPlayingBg = true;
    audioRef.current.bgPausedManually = false;
    audioRef.current.playlist = tracks;
    audioRef.current.currentTrackIndex = 0;
    
    const initialTrackKey = tracks[0];
    const audio = audioRef.current.elements[initialTrackKey];

    if (audio) {
        audio.muted = isMuted;
        audio.currentTime = 0;
        // Only play if the document is not hidden
        if (!document.hidden) {
           audio.play().catch(error => console.error(`Error playing sound ${initialTrackKey}:`, error));
        }
    }
  }, [isMuted, stopBackgroundMusic]);

  // The value provided to all consumers of the context.
  const value = {
    play,
    playBackgroundMusic,
    stopBackgroundMusic,
    toggleMute,
    isMuted,
  };

  return <AudioContext.Provider value={value}>{children}</AudioContext.Provider>;
};

// The custom hook that components will use to access the audio system.
export const useAudio = (): AudioContextType => {
  const context = useContext(AudioContext);
  if (context === undefined) {
    throw new Error('useAudio must be used within an AudioProvider');
  }
  return context;
};

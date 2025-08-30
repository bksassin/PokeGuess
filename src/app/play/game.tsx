
'use client';

import { useState, useEffect, useTransition } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, XCircle, Loader2, RefreshCw, ArrowRightToLine, HelpCircle, Volume2, VolumeX } from 'lucide-react';
import { getNewQuestion, type Question, type PokemonTCGCard } from '../actions';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";
import type { User as FirebaseUser } from 'firebase/auth';
import { updateUserScore } from '@/services/user';
import useAudio from '@/hooks/use-audio';

const SOUND_URLS = {
    background: 'https://firebasestorage.googleapis.com/v0/b/pokeguess-601ax.firebasestorage.app/o/sounds%2Fbackground-music.mp3?alt=media',
    click: 'https://firebasestorage.googleapis.com/v0/b/pokeguess-601ax.firebasestorage.app/o/sounds%2Fclick.wav?alt=media',
    correct: 'https://firebasestorage.googleapis.com/v0/b/pokeguess-601ax.firebasestorage.app/o/correct_answer.mp3?alt=media&token=c0661a27-e8e5-48aa-8ee4-df7effeb0383',
    incorrect: 'https://firebasestorage.googleapis.com/v0/b/pokeguess-601ax.firebasestorage.app/o/sounds%2Fincorrect.wav?alt=media',
    gameOver: 'https://firebasestorage.googleapis.com/v0/b/pokeguess-601ax.firebasestorage.app/o/sounds%2Fgame-over.wav?alt=media',
    restart: 'https://firebasestorage.googleapis.com/v0/b/pokeguess-601ax.firebasestorage.app/o/sounds%2Frestart.wav?alt=media',
};

/**
 * Shuffles an array in place using the Fisher-Yates algorithm.
 * @param array The array to shuffle.
 * @returns The shuffled array.
 */
function shuffle<T>(array: T[]): T[] {
  let newArray = [...array];
  for (let i = newArray.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [newArray[i], newArray[j]] = [newArray[j], newArray[i]];
  }
  return newArray;
}

function useTypewriter(text: string, speed: number = 50) {
  const [displayedText, setDisplayedText] = useState('');

  useEffect(() => {
    setDisplayedText('');
    if (text) {
      let i = 0;
      const intervalId = setInterval(() => {
        setDisplayedText(text.slice(0, i + 1));
        i++;
        if (i >= text.length) {
          clearInterval(intervalId);
        }
      }, speed);

      return () => clearInterval(intervalId);
    }
  }, [text, speed]);

  return displayedText;
}

const PokeballIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <line x1="2" y1="12" x2="22" y2="12"></line>
      <path d="M12 2a10 10 0 0 0-10 10h20a10 10 0 0 0-10-10z"></path>
      <path d="M12 22a10 10 0 0 1-10-10h20a10 10 0 0 1-10 10z"></path>
      <circle cx="12" cy="12" r="3" fill="white"></circle>
    </svg>
  );

const CardIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
        xmlns="http://www.w3.org/2000/svg"
        width="24"
        height="24"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        {...props}
    >
        <rect width="18" height="18" x="3" y="3" rx="2" ry="2" />
        <line x1="3" y1="9" x2="21" y2="9" />
        <line x1="9" y1="21" x2="9" y2="9" />
    </svg>
);


interface PokemonGameProps {
  initialPokemonList: PokemonTCGCard[];
  user: FirebaseUser | null;
}

export default function PokemonGame({ initialPokemonList, user }: PokemonGameProps) {
  const [question, setQuestion] = useState<Question | null>(null);
  const [nextQuestion, setNextQuestion] = useState<Question | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [incorrectAnswers, setIncorrectAnswers] = useState<string[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [lives, setLives] = useState(3);
  const [attempts, setAttempts] = useState(0);
  const [roundsPlayed, setRoundsPlayed] = useState(0);
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();
  const { play, pause, toggleMute, isMuted } = useAudio(SOUND_URLS);

  const isAnswered = selectedAnswer !== null;
  const isCorrect = isAnswered && selectedAnswer === question?.card.name;
  const isGameOver = lives <= 0;

  useEffect(() => {
    const bgMusic = document.querySelector('audio');
    if (bgMusic) {
        bgMusic.loop = true;
    }
    play('background');

    return () => {
        pause('background');
    }
  }, [play, pause]);

  const getMessage = () => {
    if (!question) return "";
    if (isGameOver) return `Game Over! Your final score is ${score}.`;
    if (isAnswered) {
      if (isCorrect) return `Correct! It's ${question.card.name}!`;
      return `Not quite! The answer was ${question.card.name}.`;
    }
    if (incorrectAnswers.length > 0) return "Not quite! Try again.";
    if (showHint) return `Hint: This Pokémon's type is ${question.card.type}.`;
    return "Who's that Pokémon?";
  }

  const displayedMessage = useTypewriter(getMessage());

  const generateAndSetQuestion = async (pokemonList: PokemonTCGCard[]) => {
      try {
        const newQuestion = await getNewQuestion(pokemonList);
        return newQuestion;
      } catch (error) {
         console.error("Failed to generate question:", error);
         return null;
      }
  }

  const preloadNextQuestion = () => {
    if (nextQuestion || isPending) return;

    startTransition(async () => {
       const shuffledList = shuffle([...initialPokemonList]);
       const preloaded = await generateAndSetQuestion(shuffledList);
       setNextQuestion(preloaded);
    });
  }

  const showNextQuestion = () => {
    play('click');
    setRoundsPlayed(r => r + 1);
    setSelectedAnswer(null);
    setShowHint(false);
    setAttempts(0);
    setIncorrectAnswers([]);

    if (nextQuestion) {
      setQuestion(nextQuestion);
      setNextQuestion(null);
      preloadNextQuestion();
    } else {
      setQuestion(null);
      startTransition(async () => {
        try {
          const shuffledList = shuffle([...initialPokemonList]);
          const newQuestion = await generateAndSetQuestion(shuffledList);
          setQuestion(newQuestion);
        } catch (error) {
          console.error(error);
          toast({
            title: "Error",
            description: "Could not load a new question. Please try again.",
            variant: "destructive",
          });
        }
      });
    }
  };

  const loadInitialQuestions = () => {
     startTransition(async () => {
        try {
            const initialShuffled = shuffle([...initialPokemonList]);
            const preloadedShuffled = shuffle([...initialPokemonList]);

            const [initial, preloaded] = await Promise.all([
                generateAndSetQuestion(initialShuffled),
                generateAndSetQuestion(preloadedShuffled)
            ]);

            setQuestion(initial);
            setNextQuestion(preloaded);
            setRoundsPlayed(1);
        } catch (error) {
             console.error(error);
             toast({
                title: "Error",
                description: "Could not load the first question. Please try again.",
                variant: "destructive",
             });
        }
    });
  }

  useEffect(() => {
    loadInitialQuestions();
  }, [initialPokemonList]);

  useEffect(() => {
    if (isGameOver) {
        play('gameOver');
        if (user) {
            updateUserScore(user.uid, score, roundsPlayed);
        }
    }
  }, [isGameOver, user, score, roundsPlayed, play]);


  const handleAnswerClick = (answer: string) => {
    if (isAnswered || !question || isGameOver) return;
    play('click');

    const isCorrectAnswer = answer === question.card.name;

    if (isCorrectAnswer) {
      play('correct');
      setSelectedAnswer(answer);
      if (attempts === 0) {
        setScore(s => s + 50); // First try
      } else if (attempts === 1) {
        setScore(s => s + 25); // Second try
      }
    } else {
      play('incorrect');
      setIncorrectAnswers(prev => [...prev, answer]);
      setAttempts(a => a + 1);
      
      if (attempts + 1 >= 2) {
        // This was the second wrong guess, so end the turn and lose a life
        setLives(l => l - 1);
        setSelectedAnswer(answer); // Set this to lock the board
      }
    }
  };

  const handleHintClick = () => {
    if (isAnswered || showHint || score < 20 || isGameOver) return;
    play('click');
    setScore(s => s - 20);
    setShowHint(true);
  }

  const handleSkipClick = () => {
    if (score < 100 || isGameOver) return;
    play('click');
    setScore(s => s - 100);
    showNextQuestion();
  };
  
  const resetGame = () => {
    play('restart');
    setScore(0);
    setLives(3);
    setRoundsPlayed(0);
    setSelectedAnswer(null);
    setIncorrectAnswers([]);
    setShowHint(false);
    setAttempts(0);
    setQuestion(null);
    setNextQuestion(null);
    loadInitialQuestions();
  }

  if (isGameOver && !isAnswered) {
    // This ensures the board locks and shows the final message when lives hit 0.
    setSelectedAnswer('game-over'); 
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4 bg-gray-900">
      <div className="w-full max-w-4xl mx-auto grid md:grid-cols-[55%_45%] gap-0">
        {/* Left side: Pokédex */}
        <div className="relative bg-[#c00] rounded-l-2xl border-4 border-t-red-400 border-l-red-400 border-b-red-900 border-r-[#900] shadow-2xl p-4 flex flex-col items-center">
            {/* Hinge */}
            <div
              className="absolute top-0 bottom-0 -right-4 w-8 z-10 hidden md:flex flex-col justify-between items-center py-4"
              style={{
                background: 'linear-gradient(to right, #800, #a00, #800)',
                boxShadow: 'inset 2px 0 4px rgba(0,0,0,0.4)',
              }}
            >
              {[...Array(18)].map((_, i) => (
                <div
                  key={i}
                  className="w-full h-1"
                  style={{
                    background: 'linear-gradient(to right, #9f0000, #7f0000, #9f0000)',
                  }}
                />
              ))}
            </div>

            {/* Top decorative elements */}
            <div className="w-full flex items-center justify-between mb-2">
                 <div className="flex items-start gap-4">
                    {/* Shiny Lens */}
                     <div className="relative w-12 h-12">
                      <div className="absolute inset-0 bg-gray-300 rounded-full border-2 border-gray-400"></div>
                      <div className="absolute inset-1 bg-cyan-500 rounded-full"></div>
                      <div className="absolute inset-2 bg-gradient-to-br from-cyan-300 to-cyan-600 rounded-full"></div>
                      <div
                        className="absolute top-1.5 left-1.5 w-3 h-3 bg-white/50 rounded-full blur-sm"
                        style={{ transform: 'rotate(-45deg)' }}
                      ></div>
                       <div
                        className="absolute top-2 left-3 w-4 h-1 bg-white/40 rounded-full blur-sm"
                        style={{ transform: 'rotate(-45deg)' }}
                      ></div>
                    </div>
                     <div className="flex gap-1 mt-2">
                        <div className="w-3 h-3 bg-red-500 rounded-full border border-black/50"></div>
                        <div className="w-3 h-3 bg-yellow-400 rounded-full border border-black/50"></div>
                        <div className="w-3 h-3 bg-green-500 rounded-full border border-black/50"></div>
                    </div>
                </div>
                 <div className="bg-gray-800/50 text-white font-bold py-1 px-3 rounded-lg shadow-md text-center mr-4">
                    Score: {score}
                </div>
            </div>

            {/* Card display */}
             <div className="aspect-[63/88] w-full max-w-xs rounded-lg flex items-center justify-center bg-black/30 p-2 shadow-inner flex-grow">
                <div className="w-full h-full bg-gray-700/50 rounded-md relative shadow-lg">
                    {(isPending && !question) || !question ? (
                        <Skeleton className="w-full h-full rounded-lg bg-gray-500/50" />
                    ) : (
                        question && (
                            <Image
                                src={question.card.imageUrl}
                                alt="Pokemon Card"
                                fill
                                priority
                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                className={cn(
                                    "object-contain rounded-lg transition-all duration-500",
                                    !isAnswered && 'blur-md'
                                )}
                                data-ai-hint="pokemon card"
                            />
                        )
                    )}
                    {(isPending && !question) && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
                            <Loader2 className="h-12 w-12 animate-spin text-white" />
                        </div>
                    )}
                </div>
            </div>
             <div className="absolute bottom-4 right-4">
                <Button onClick={toggleMute} variant="ghost" size="icon" className="text-white hover:bg-white/10">
                    {isMuted ? <VolumeX /> : <Volume2 />}
                </Button>
            </div>
        </div>

        {/* Right side: Choices and controls */}
        <div className="relative bg-[#c00] text-gray-900 dark:text-gray-100 rounded-r-2xl p-6 flex flex-col justify-center shadow-lg border-4 border-t-red-400 border-r-red-900 border-b-red-900 border-l-[#c00]">
           <div className="absolute top-4 right-6 flex items-center gap-4">
                <div className="bg-gray-800/50 text-white font-bold py-1 px-3 rounded-lg shadow-md flex items-center gap-2">
                    <CardIcon className="h-5 w-5" />
                    <span>{roundsPlayed}</span>
                </div>
                <div className="bg-gray-800/50 text-white font-bold py-1 px-3 rounded-lg shadow-md flex items-center gap-2">
                    <span>Lives:</span>
                    <div className="flex gap-1">
                        {Array.from({ length: 3 }).map((_, i) => (
                        <PokeballIcon key={i} className={cn("h-5 w-5", i < lives ? 'text-white' : 'text-gray-700')} />
                        ))}
                    </div>
                </div>
            </div>
          <div className="flex-grow flex flex-col justify-center">
            {/* Digital Screen */}
            <div className="bg-gray-900 text-green-400 font-mono p-4 rounded-lg shadow-inner mb-6 text-center text-lg h-24 flex items-center justify-center">
              <span>{displayedMessage}</span>
            </div>

            <div className="bg-black/30 p-4 rounded-lg shadow-inner mb-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {question ? (
                      question.choices.map((choice) => {
                        const isTheCorrectAnswer = choice === question.card.name;
                        const isSelected = selectedAnswer === choice;
                        const isIncorrectAndSelected = incorrectAnswers.includes(choice);
                        const isButtonDisabled = isAnswered || isIncorrectAndSelected || isGameOver;

                        return (
                          <Button
                            key={choice}
                            onClick={() => handleAnswerClick(choice)}
                            disabled={isButtonDisabled}
                            variant="secondary"
                            className={cn(
                              'flex h-auto py-3 px-4 justify-center text-center text-base font-bold transition-transform text-gray-800 rounded-lg shadow-md whitespace-normal',
                              // Default raised state
                              'bg-gray-300 border-b-4 border-gray-500',
                              'hover:bg-gray-200',
                              // Pushed-in active state
                              'active:bg-gray-400 active:border-b-0 active:translate-y-1',
                              // Disabled state
                              'disabled:bg-gray-400/50 disabled:border-b-4 disabled:border-gray-600/50 disabled:cursor-not-allowed disabled:hover:bg-gray-400/50 disabled:active:translate-y-0 disabled:text-gray-200',
                              
                              // Wrong answer selected
                              isIncorrectAndSelected && 'bg-red-500 border-red-700 text-white ring-red-400 hover:bg-red-500/90 active:bg-red-600 opacity-50',

                              // Final answer states
                              isAnswered && isTheCorrectAnswer && 'bg-green-500 border-green-700 text-white ring-green-400 hover:bg-green-500/90 active:bg-green-600',
                              isAnswered && !isTheCorrectAnswer && isSelected && 'bg-red-500 border-red-700 text-white ring-red-400 hover:bg-red-500/90 active:bg-red-600',
                              isAnswered && !isSelected && isTheCorrectAnswer && 'bg-green-500/50 border-green-700/50'
                            )}
                          >
                            <div className="flex items-center justify-center gap-3">
                              {isAnswered && isTheCorrectAnswer && <CheckCircle2 className="h-5 w-5 flex-shrink-0" />}
                              {(isSelected || isIncorrectAndSelected) && !isTheCorrectAnswer && <XCircle className="h-5 w-5 flex-shrink-0" />}
                              <span className="flex-1">{choice}</span>
                            </div>
                          </Button>
                        );
                      })
                    ) : (
                      Array.from({ length: 4 }).map((_, i) => (
                        <Skeleton key={i} className="h-[58px] w-full bg-gray-500/50" />
                      ))
                    )}
                  </div>
            </div>
            </div>

             <div className="mt-auto flex justify-center items-center gap-4">
              {isGameOver ? (
                 <Button
                    onClick={resetGame}
                    className={cn(
                    'h-auto py-2 px-6 justify-center text-center text-lg font-bold transition-transform text-white rounded-lg shadow-md',
                    'bg-blue-600 border-b-4 border-blue-800',
                    'hover:bg-blue-500',
                    'active:bg-blue-700 active:border-b-0 active:translate-y-1'
                    )}
                >
                    <RefreshCw className="mr-2 h-5 w-5" />
                    Play Again
                </Button>
              ) : (
                <>
                  <Button
                    onClick={showNextQuestion}
                    disabled={!isAnswered || isGameOver}
                    className={cn(
                      'h-auto py-1 px-3 justify-center text-center text-sm font-bold transition-transform text-white rounded-lg shadow-md',
                      'bg-red-700 border-b-4 border-red-900',
                      'hover:bg-red-600',
                      'active:bg-red-800 active:border-b-0 active:translate-y-1',
                      'disabled:bg-gray-600 disabled:border-b-4 disabled:border-gray-800 disabled:cursor-not-allowed disabled:hover:bg-gray-600 disabled:active:translate-y-0'
                    )}
                  >
                    {isPending && !nextQuestion ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                    Next
                  </Button>
                  <Button
                    onClick={handleSkipClick}
                    disabled={(isPending && !nextQuestion) || score < 100 || isAnswered || isGameOver}
                    className={cn(
                      'h-auto py-1 px-3 justify-center text-center text-sm font-bold transition-transform text-white rounded-lg shadow-md',
                      'bg-red-700 border-b-4 border-red-900',
                      'hover:bg-red-600',
                      'active:bg-red-800 active:border-b-0 active:translate-y-1',
                      'disabled:bg-gray-600 disabled:border-b-4 disabled:border-gray-800 disabled:cursor-not-allowed disabled:hover:bg-gray-600 disabled:active:translate-y-0'
                    )}
                  >
                    <ArrowRightToLine className="mr-2 h-4 w-4" />
                    Skip
                  </Button>
                   <Button
                        onClick={handleHintClick}
                        disabled={isAnswered || showHint || score < 20 || isGameOver}
                        className={cn(
                            'h-auto py-1 px-2 justify-center text-center text-sm font-bold transition-transform text-gray-800 rounded-lg shadow-md',
                            'bg-yellow-400 border-b-4 border-yellow-600',
                            'hover:bg-yellow-300',
                            'active:bg-yellow-500 active:border-b-0 active:translate-y-1',
                            'disabled:bg-gray-600 disabled:border-b-4 disabled:border-gray-800 disabled:cursor-not-allowed disabled:hover:bg-gray-600 disabled:active:translate-y-0 disabled:text-white'
                        )}
                    >
                        Hint
                        <HelpCircle className="ml-1 h-4 w-4" />
                    </Button>
                </>
              )}
            </div>
        </div>
      </div>
    </main>
  );
}


'use client';

import { useState, useEffect, useTransition } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, XCircle, Loader2, RefreshCw, ArrowRightToLine, HelpCircle } from 'lucide-react';
import { getNewQuestion, type Question, type PokemonTCGCard } from '../actions';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";
import type { User as FirebaseUser } from 'firebase/auth';
import { updateUserScore } from '@/services/user';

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

export default function PokemonGameMobile({ initialPokemonList, user }: PokemonGameProps) {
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

  const isAnswered = selectedAnswer !== null;
  const isCorrect = isAnswered && selectedAnswer === question?.card.name;
  const isGameOver = lives <= 0;

  const getMessage = () => {
    if (!question) return "";
    if (isGameOver) return `Game Over! Final score: ${score}.`;
    if (isAnswered) {
      if (isCorrect) return `Correct! It's ${question.card.name}!`;
      return `Nope! It was ${question.card.name}.`;
    }
    if (incorrectAnswers.length > 0) return "Not quite! Try again.";
    if (showHint) return `Hint: It's a ${question.card.type} type.`;
    return "Who's that Pokémon?";
  }

  const displayedMessage = useTypewriter(getMessage(), 40);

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
            description: "Could not load a new question.",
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
                description: "Could not load the first question.",
                variant: "destructive",
             });
        }
    });
  }

  useEffect(() => {
    loadInitialQuestions();
  }, [initialPokemonList]);

  useEffect(() => {
    if (isGameOver && user) {
        updateUserScore(user.uid, score, roundsPlayed);
    }
  }, [isGameOver, user, score, roundsPlayed]);


  const handleAnswerClick = (answer: string) => {
    if (isAnswered || !question || isGameOver) return;
    const isCorrectAnswer = answer === question.card.name;
    if (isCorrectAnswer) {
      setSelectedAnswer(answer);
      if (attempts === 0) setScore(s => s + 50);
      else if (attempts === 1) setScore(s => s + 25);
    } else {
      setIncorrectAnswers(prev => [...prev, answer]);
      setAttempts(a => a + 1);
      if (attempts + 1 >= 2) {
        setLives(l => l - 1);
        setSelectedAnswer(answer);
      }
    }
  };

  const handleHintClick = () => {
    if (isAnswered || showHint || score < 20 || isGameOver) return;
    setScore(s => s - 20);
    setShowHint(true);
  }

  const handleSkipClick = () => {
    if (score < 100 || isGameOver) return;
    setScore(s => s - 100);
    showNextQuestion();
  };
  
  const resetGame = () => {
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
    setSelectedAnswer('game-over'); 
  }

  return (
    <main className="flex h-full w-full flex-col items-center justify-center p-2 bg-gray-900 overflow-auto">
        <div className="w-full max-w-4xl @container">
            {/* Main container for both orientations */}
            <div className="flex flex-col @[40rem]:flex-row h-full w-full items-stretch gap-2">
                {/* Left side: Image and top bar */}
                <div className="flex w-full @[40rem]:w-[45%] flex-col gap-2">
                    <div className="flex items-center justify-between rounded-lg bg-red-700 p-2 border-2 border-red-800">
                        <div className="flex items-center gap-2">
                            <span className="text-white font-bold text-sm">Score: {score}</span>
                        </div>
                        <div className="flex items-center gap-1">
                            {Array.from({ length: 3 }).map((_, i) => (
                                <PokeballIcon key={i} className={cn("h-4 w-4", i < lives ? 'text-white' : 'text-gray-600')} />
                            ))}
                        </div>
                    </div>
                    <div className="relative aspect-video @[40rem]:aspect-auto @[40rem]:flex-grow rounded-lg bg-black/30 p-1 shadow-inner">
                        {(isPending && !question) || !question ? (
                            <Skeleton className="w-full h-full rounded-lg bg-gray-500/50" />
                        ) : (
                            question && (
                                <Image
                                    src={question.card.imageUrl}
                                    alt="Pokemon Card"
                                    fill
                                    priority
                                    sizes="50vw"
                                    className={cn("object-contain rounded-md transition-all duration-500", !isAnswered && 'blur-md')}
                                    data-ai-hint="pokemon card"
                                />
                            )
                        )}
                        {(isPending && !question) && (
                            <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
                                <Loader2 className="h-8 w-8 animate-spin text-white" />
                            </div>
                        )}
                    </div>
                </div>
                {/* Right side: Controls */}
                <div className="flex w-full @[40rem]:w-[55%] flex-col justify-between gap-2 rounded-lg bg-red-700 p-2 border-2 border-red-800">
                    <div className="bg-gray-900 text-green-400 font-mono p-2 rounded-lg shadow-inner text-center text-sm flex items-center justify-center min-h-[4rem]">
                    <span>{displayedMessage}</span>
                    </div>
                    
                    <div className="flex-grow flex flex-col justify-center gap-2">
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
                                size="sm"
                                className={cn(
                                'h-auto py-1.5 px-2 text-xs font-bold transition-transform text-gray-800 rounded-md shadow-sm whitespace-normal',
                                'bg-gray-300 border-b-2 border-gray-500', 'active:border-b-0 active:translate-y-0.5',
                                'disabled:bg-gray-400/50 disabled:border-gray-600/50 disabled:active:translate-y-0 disabled:text-gray-200',
                                isIncorrectAndSelected && 'bg-red-500 border-red-700 text-white opacity-50',
                                isAnswered && isTheCorrectAnswer && 'bg-green-500 border-green-700 text-white',
                                isAnswered && !isTheCorrectAnswer && isSelected && 'bg-red-500 border-red-700 text-white',
                                isAnswered && !isSelected && isTheCorrectAnswer && 'bg-green-500/50 border-green-700/50'
                                )}
                            >
                                <div className="flex items-center justify-center gap-1">
                                {isAnswered && isTheCorrectAnswer && <CheckCircle2 className="h-4 w-4 flex-shrink-0" />}
                                {(isSelected || isIncorrectAndSelected) && !isTheCorrectAnswer && <XCircle className="h-4 w-4 flex-shrink-0" />}
                                <span className="flex-1 text-center">{choice}</span>
                                </div>
                            </Button>
                            );
                        })
                        ) : (
                        Array.from({ length: 4 }).map((_, i) => (
                            <Skeleton key={i} className="h-10 w-full bg-gray-500/50" />
                        ))
                        )}
                    </div>
                    
                    <div className="flex justify-center items-center gap-2">
                    {isGameOver ? (
                        <Button onClick={resetGame} size="sm" className="bg-blue-600 hover:bg-blue-500 text-white text-base py-2 flex-grow">
                            <RefreshCw className="mr-2 h-4 w-4" /> Play Again
                        </Button>
                    ) : (
                        <>
                        <Button onClick={showNextQuestion} disabled={!isAnswered || isGameOver} size="sm" className="bg-red-800 hover:bg-red-700 text-white text-sm p-2 flex-1">
                            {isPending && !nextQuestion ? <Loader2 className="h-4 w-4 animate-spin" /> : <RefreshCw className="h-4 w-4" />}
                        </Button>
                        <Button onClick={handleSkipClick} disabled={(isPending && !nextQuestion) || score < 100 || isAnswered || isGameOver} size="sm" className="bg-red-800 hover:bg-red-700 text-white text-sm p-2 flex-1">
                            <ArrowRightToLine className="h-4 w-4" />
                        </Button>
                        <Button onClick={handleHintClick} disabled={isAnswered || showHint || score < 20 || isGameOver} size="sm" className="bg-yellow-400 hover:bg-yellow-300 text-black text-sm p-2 flex-1">
                                <HelpCircle className="h-4 w-4" />
                            </Button>
                        </>
                    )}
                    </div>
                </div>
            </div>
        </div>
        {/* We add this style tag to use container queries for orientation, which is more robust than CSS media queries for components */}
        <style jsx>{`
            .@[40rem]\\:flex-row {
                flex-direction: column;
            }
            .@[40rem]\\:w-\\[45\\%\\] {
                width: 100%;
            }
            .@[40rem]\\:w-\\[55\\%\\] {
                width: 100%;
            }
            .@[40rem]\\:flex-grow {
                flex-grow: 0;
            }
             @media (min-width: 40rem) and (orientation: landscape) {
                .@[40rem]\\:flex-row {
                    flex-direction: row;
                }
                .@[40rem]\\:w-\\[45\\%\\] {
                    width: 45%;
                }
                .@[40rem]\\:w-\\[55\\%\\] {
                    width: 55%;
                }
                 .@[40rem]\\:flex-grow {
                    flex-grow: 1;
                }
            }
        `}</style>
    </main>
  );
}

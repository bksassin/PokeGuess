
'use client';

import { useState, useEffect, useTransition, useRef } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, XCircle, Loader2, Volume2, VolumeX, X, PlusSquare } from 'lucide-react';
import { type Question } from '../actions';
import { cn, shuffle } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";
import type { User as FirebaseUser } from 'firebase/auth';
import { updateUserScore, catchPokemon, releasePokemon, UserProfileWithBadges, BADGE_TIERS } from '@/services/user';
import { useAudio } from '@/hooks/use-audio';
import { getRandomCardsFromFirestore } from '@/services/pokemon';
import { submitScoreAction } from '../actions';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter, DialogClose } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';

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

const PokeballIcon = ({ active = true, ...props }) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <g>
        <path d="M12 2a10 10 0 0 0-10 10h20a10 10 0 0 0-10-10z" fill={active ? '#dc2626' : '#4b5563'} stroke={active ? '#1f2937' : '#374151'} />
        <path d="M12 22a10 10 0 0 1-10-10h20a10 10 0 0 1-10 10z" fill={active ? 'white' : '#9ca3af'} stroke={active ? '#1f2937' : '#374151'} />
        <line x1="2" y1="12" x2="22" y2="12" stroke={active ? '#1f2937' : '#374151'} />
        <circle cx="12" cy="12" r="3" fill={active ? 'white' : '#9ca3af'} stroke={active ? '#1f2937' : '#374151'} />
      </g>
    </svg>
  );


interface PokemonStorageFullDialogProps {
    isOpen: boolean;
    onOpenChange: (isOpen: boolean) => void;
    currentPokemon: UserProfileWithBadges['caughtPokemon'];
    newPokemonUrl: string;
    onReplace: (urlToReplace: string) => void;
}

const PokemonStorageFullDialog = ({ isOpen, onOpenChange, currentPokemon, newPokemonUrl, onReplace }: PokemonStorageFullDialogProps) => (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
        <DialogContent>
            <DialogHeader>
                <DialogTitle>Pokémon Storage Full</DialogTitle>
                <DialogDescription>
                    Your storage is full. To catch this new Pokémon, you must release one you've already caught.
                </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-4 py-4">
                <div>
                    <h4 className="font-bold text-center mb-2">New Pokémon</h4>
                    <Image src={newPokemonUrl} alt="New Pokémon" width={150} height={210} className="rounded-lg mx-auto" />
                </div>
                 <div>
                    <h4 className="font-bold text-center mb-2">Choose to Release</h4>
                     <ScrollArea className="h-64">
                        <div className="grid grid-cols-2 gap-2 pr-4">
                            {currentPokemon.map(url => (
                                <button key={url} onClick={() => onReplace(url)} className="relative aspect-[63/88] w-full h-auto rounded-md overflow-hidden ring-2 ring-transparent hover:ring-destructive focus:ring-destructive">
                                    <Image src={url} alt="Caught Pokémon" layout="fill" objectFit="cover" />
                                </button>
                            ))}
                        </div>
                    </ScrollArea>
                 </div>
            </div>
            <DialogFooter>
                <DialogClose asChild>
                    <Button variant="outline">Let it go</Button>
                </DialogClose>
            </DialogFooter>
        </DialogContent>
    </Dialog>
)

interface PokemonGameProps {
  user: FirebaseUser | null;
  userProfile: UserProfileWithBadges | null;
  onGameEnd: (finalScore: number, finalRounds: number) => void;
  onProfileUpdate: () => void;
  onBadgeEarned: (badge: any) => void;
}

export default function PokemonGameMobile({ user, userProfile, onGameEnd, onProfileUpdate, onBadgeEarned }: PokemonGameProps) {
  const [question, setQuestion] = useState<Question | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [incorrectAnswers, setIncorrectAnswers] = useState<string[]>([]);
  const [showHint, setShowHint] = useState(false);
  const [score, setScore] = useState(0);
  const [scoreChange, setScoreChange] = useState<{ value: number; key: number } | null>(null);
  const [lives, setLives] = useState(3);
  const [lifeLost, setLifeLost] = useState(false);
  const [attempts, setAttempts] = useState(0);
  const [roundsPlayed, setRoundsPlayed] = useState(0);
  const [isPending, startTransition] = useTransition();
  const [isCatching, setIsCatching] = useState(false);
  const [showStorageFullDialog, setShowStorageFullDialog] = useState(false);
  const { toast } = useToast();
  const { play, toggleMute, isMuted, playBackgroundMusic, stopBackgroundMusic } = useAudio();

  const isAnswered = selectedAnswer !== null;
  const isCorrect = isAnswered && selectedAnswer === question?.card.name;
  const isGameOver = lives <= 0;
  
  const canCatch = isCorrect && user && (userProfile?.badges.find(b => b.catchLimit > 0) || (userProfile?.roundsPlayed || 0) >= (BADGE_TIERS[0]?.rounds || 10));

  const updateScore = (points: number) => {
    setScore(s => s + points);
    setScoreChange({ value: points, key: Date.now() });
  };

  useEffect(() => {
    if (scoreChange) {
      const timer = setTimeout(() => setScoreChange(null), 1000); // Animation duration
      return () => clearTimeout(timer);
    }
  }, [scoreChange]);

  const loseLife = () => {
    setLifeLost(true);
    setLives(l => l - 1);
    setTimeout(() => setLifeLost(false), 500); // Reset after animation
  };
  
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

 const generateAndSetQuestion = () => {
    startTransition(async () => {
      try {
        const fourPokemon = await getRandomCardsFromFirestore(4);

        // Designate a random one as the correct answer
        const correctPokemon = fourPokemon[Math.floor(Math.random() * fourPokemon.length)];

        // The choices are the names of all four Pokémon
        const choices = fourPokemon.map(p => p.name);

        // Shuffle the choices so the correct answer isn't always first
        const allChoices = shuffle(choices);

        setQuestion({
            card: {
                id: correctPokemon.id,
                name: correctPokemon.name,
                imageUrl: correctPokemon.images.small,
                type: correctPokemon.types[0],
            },
            choices: allChoices,
        });

      } catch (error) {
         console.error("Failed to generate question:", error);
         toast({ title: "Error", description: "Could not load a new question.", variant: "destructive" });
      }
    });
  }

  const showNextQuestion = async () => {
    const newRoundsPlayed = roundsPlayed + 1;
    setRoundsPlayed(newRoundsPlayed);

    if (user) {
        // Check for new badge earned right after incrementing rounds
        const oldBadgeCount = userProfile?.badges?.length || 0;
        const newBadges = BADGE_TIERS.filter(b => newRoundsPlayed >= b.rounds);
        if (newBadges.length > oldBadgeCount) {
            onBadgeEarned(newBadges[newBadges.length - 1]);
        }
        
        await updateUserScore(user.uid, score, newRoundsPlayed);
        onProfileUpdate(); // This will trigger the badge check in the parent
    }

    setSelectedAnswer(null);
    setShowHint(false);
    setAttempts(0);
    setIncorrectAnswers([]);
    setQuestion(null); // Clear current question
    generateAndSetQuestion();
  };

  useEffect(() => {
    generateAndSetQuestion();
    playBackgroundMusic();
    
    return () => {
        stopBackgroundMusic();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (isGameOver) {
        if (user) {
            submitScoreAction(user, score, roundsPlayed);
        }
        stopBackgroundMusic();
        onGameEnd(score, roundsPlayed);
    }
  }, [isGameOver, user, score, roundsPlayed, stopBackgroundMusic, onGameEnd]);


  const handleAnswerClick = (answer: string) => {
    if (isAnswered || !question || isGameOver) return;

    const isCorrectAnswer = answer === question.card.name;
    if (isCorrectAnswer) {
      play('correct');
      setSelectedAnswer(answer);
      if (attempts === 0) updateScore(50);
      else if (attempts === 1) updateScore(25);
    } else {
      play('incorrect');
      setIncorrectAnswers(prev => [...prev, answer]);
      setAttempts(a => a + 1);
      if (attempts + 1 >= 2) {
        loseLife();
        setSelectedAnswer(answer);
      }
    }
  };

  const handleHintClick = () => {
    if (isAnswered || showHint || score < 20 || isGameOver) return;
    updateScore(-20);
    setShowHint(true);
  }

  const handleSkipClick = () => {
    if (score < 100 || isGameOver) return;
    updateScore(-100);
    showNextQuestion();
  };
  
    const handleCatchClick = async () => {
        if (!user || !question || isCatching) return;
        setIsCatching(true);
        const result = await catchPokemon(user.uid, question.card.imageUrl);
        if (result.success) {
            toast({ title: 'Caught!', description: `${question.card.name} was added to your collection.` });
            onProfileUpdate();
        } else if (result.isFull) {
            setShowStorageFullDialog(true);
        } else {
            toast({ title: 'Catch Failed', description: result.message, variant: 'destructive' });
        }
        setIsCatching(false);
    }

    const handleReplacePokemon = async (urlToReplace: string) => {
        if (!user || !question) return;
        setIsCatching(true);
        setShowStorageFullDialog(false);
        const result = await releasePokemon(user.uid, urlToReplace, question.card.imageUrl);
        if(result.success) {
            toast({ title: 'Storage Updated!', description: `${question.card.name} was caught and stored.` });
            onProfileUpdate();
        } else {
            toast({ title: 'Error', description: result.message, variant: 'destructive' });
        }
        setIsCatching(false);
    }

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
    
    if (user) {
        updateUserScore(user.uid, 0, 0).then(() => onProfileUpdate());
    }
    
    generateAndSetQuestion();
    playBackgroundMusic();
  }

  if (isGameOver && !isAnswered) {
    setSelectedAnswer('game-over'); 
  }

  return (
    <main className="flex h-full w-full flex-col items-center justify-center p-2 bg-gray-900 overflow-hidden">
        <PokemonStorageFullDialog 
            isOpen={showStorageFullDialog}
            onOpenChange={setShowStorageFullDialog}
            currentPokemon={userProfile?.caughtPokemon || []}
            newPokemonUrl={question?.card.imageUrl || ''}
            onReplace={handleReplacePokemon}
       />
      <div className="w-full max-w-4xl @container h-full">
        <div className="flex flex-col @[40rem]:flex-row items-stretch gap-0 h-full">
          {/* Left side: Image and top bar */}
          <div className="flex flex-grow w-full @[40rem]:w-1/2 flex-col gap-2 rounded-t-lg @[40rem]:rounded-l-lg @[40rem]:rounded-tr-none bg-red-700 p-2 border-2 border-b-0 @[40rem]:border-r-0 @[40rem]:border-b-2 border-red-800 min-h-0">
            <div className="flex items-center justify-between">
              <div className="flex items-start gap-2">
                 <div className="relative w-6 h-6">
                  <div className="absolute inset-0 bg-gray-300 rounded-full border-2 border-gray-400"></div>
                  <div className="absolute inset-0.5 bg-cyan-500 rounded-full"></div>
                  <div className="absolute inset-1 bg-gradient-to-br from-cyan-300 to-cyan-600 rounded-full"></div>
                  <div className="absolute top-1 left-1 w-2 h-2 bg-white/50 rounded-full blur-sm" style={{ transform: 'rotate(-45deg)' }}></div>
                  <div className="absolute top-1.5 left-2 w-3 h-0.5 bg-white/40 rounded-full blur-sm" style={{ transform: 'rotate(-45deg)' }}></div>
                </div>
                <div className="flex gap-1 mt-1">
                    <div className="w-2 h-2 bg-red-500 rounded-full border border-black/50"></div>
                    <div className="w-2 h-2 bg-yellow-400 rounded-full border border-black/50"></div>
                    <div className="w-2 h-2 bg-green-500 rounded-full border border-black/50"></div>
                </div>
              </div>

              <div className="flex flex-col items-center text-white">
                 <span className="font-bold text-sm">Score: {score}</span>
              </div>
            
              <div className={cn("flex items-center gap-2 text-white rounded-full p-1", lifeLost && 'animate-life-lost')}>
                {Array.from({ length: 3 }).map((_, i) => (
                  <PokeballIcon key={i} active={i < lives} className="h-5 w-5" />
                ))}
              </div>
            </div>
            <div className="relative flex flex-grow self-stretch items-center justify-center gap-2 rounded-lg bg-red-700 p-1 shadow-inner min-h-0">
                <div className="flex items-center justify-center w-8 text-white @[40rem]:hidden">
                    {!isGameOver && (
                        <Button onClick={toggleMute} variant="ghost" size="icon" className="text-white hover:bg-white/10 h-6 w-6">
                            {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                        </Button>
                    )}
                </div>
                <div className="relative flex-1 self-stretch flex items-center justify-center flex-grow min-h-0">
                  <div className="relative w-full max-w-[18rem] aspect-[63/88] max-h-full">
                    {isPending || !question ? (
                      <Skeleton className="w-full h-full rounded-lg bg-red-800/50" />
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
                    {scoreChange && (
                        <span
                          key={scoreChange.key}
                          className={cn(
                            'absolute inset-0 flex items-center justify-center text-4xl font-bold animate-score-pop pointer-events-none',
                            scoreChange.value > 0 ? 'text-green-400' : 'text-yellow-400'
                          )}
                        >
                          {scoreChange.value > 0 ? `+${scoreChange.value}` : scoreChange.value}
                        </span>
                     )}
                    {(isPending || !question) && (
                      <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
                        <Loader2 className="h-8 w-8 animate-spin text-white" />
                      </div>
                    )}
                  </div>
                </div>
                 <div className="flex items-center justify-center w-8 text-white @[40rem]:hidden">
                    <X className="h-4 w-4" />
                    <span className="text-sm font-bold">{roundsPlayed}</span>
                </div>
            </div>
          </div>
          
          {/* Hinge */}
          <div className="h-2 w-full @[40rem]:h-auto @[40rem]:w-2 bg-[#7c0b0b] flex @[40rem]:flex-col items-center justify-center gap-1">
            {Array.from({length: 12}).map((_, i) => (
              <div key={i} className="w-4 h-0.5 @[40rem]:w-0.5 @[40rem]:h-4 bg-[#b92424] rounded-full" />
            ))}
          </div>

          {/* Right side: Controls */}
          <div className="flex w-full @[40rem]:w-1/2 flex-col rounded-b-lg @[40rem]:rounded-r-lg @[40rem]:rounded-bl-none bg-red-700 p-2 border-2 border-t-0 @[40rem]:border-l-0 @[40rem]:border-t-2 border-red-800 @[40rem]:justify-between">
            <div className="hidden @[40rem]:flex items-center justify-between text-white text-sm font-bold">
                 <div className="flex items-center">
                    <X className="h-4 w-4" />
                    <span>{roundsPlayed}</span>
                 </div>
                 {!isGameOver && (
                    <Button onClick={toggleMute} variant="ghost" size="icon" className="text-white hover:bg-white/10 h-6 w-6">
                        {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    </Button>
                 )}
            </div>
            <div className="flex flex-col @[40rem]:justify-center flex-grow gap-2">
                <div className="flex flex-col @[40rem]:flex-grow justify-center gap-2">
                    <div className="bg-gray-900 text-green-400 font-mono p-2 rounded-lg shadow-inner text-center text-sm flex items-center justify-center min-h-[4rem]">
                    <span>{displayedMessage}</span>
                    </div>
                    
                    <div className="flex flex-col justify-center gap-2">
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
                                'h-auto py-1.5 px-2 text-xs font-bold transition-transform text-white rounded-md shadow-sm whitespace-normal',
                                'bg-red-600 border-b-2 border-red-800', 'active:border-b-0 active:translate-y-0.5',
                                'disabled:bg-red-600/50 disabled:border-red-800/50 disabled:active:translate-y-0 disabled:text-gray-200',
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
                </div>
            </div>

            <div className="mt-2 @[40rem]:mt-auto">
              <div className="flex justify-center items-center gap-2">
                {isGameOver ? (
                  <Button onClick={resetGame} size="sm" className="bg-blue-600 hover:bg-blue-500 text-white text-base py-2 flex-grow">
                     Play Again
                  </Button>
                ) : (
                  <>
                    <Button onClick={showNextQuestion} disabled={!isAnswered || isGameOver || isPending} size="sm" className="bg-blue-600 hover:bg-blue-500 text-white text-sm p-2 flex-1">
                      {isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Next'}
                    </Button>
                     {canCatch && (
                         <Button onClick={handleCatchClick} disabled={isCatching || isPending || !isCorrect} size="sm" className="bg-green-600 hover:bg-green-500 text-white text-sm p-2 flex-1">
                            {isCatching ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlusSquare className="h-4 w-4" />} Catch
                         </Button>
                     )}
                    <Button onClick={handleSkipClick} disabled={isPending || score < 100 || isAnswered || isGameOver} size="sm" className="bg-orange-600 hover:bg-orange-500 text-white text-sm p-2 flex-1">
                      Skip
                    </Button>
                    <Button onClick={handleHintClick} disabled={isAnswered || showHint || score < 20 || isGameOver} size="sm" className="bg-yellow-500 hover:bg-yellow-400 text-black text-sm p-2 flex-1">
                      Hint
                    </Button>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* We add this style tag to use container queries for orientation, which is more robust than CSS media queries for components */}
      <style jsx>{`
        .@[40rem]\\:flex-row {
          flex-direction: column;
        }
        .@[40rem]\\:w-1\\/2 {
          width: 100%;
        }
         .@[40rem]\\:rounded-l-lg {
          border-radius: 0.5rem 0.5rem 0 0;
        }
        .@[40rem]\\:rounded-r-lg {
          border-radius: 0 0 0.5rem 0.5rem;
        }
         .@[40rem]\\:border-r-0 {
          border-right-width: 2px;
        }
         .@[40rem]\\:border-l-0 {
           border-left-width: 2px;
        }
         .@[40rem]\\:border-b-2 {
           border-bottom-width: 0;
        }
         .@[40rem]\\:border-t-2 {
            border-top-width: 0;
        }
        .@[40rem]\\:flex-grow {
          flex-grow: 0;
        }
        .@[40rem]\\:mt-auto {
            margin-top: 0;
        }
        @media (min-width: 40rem) and (orientation: landscape) {
          .@[40rem]\\:flex-row {
            flex-direction: row;
          }
          .@[40rem]\\:w-1\\/2 {
            width: 50%;
          }
           .@[40rem]\\:rounded-l-lg {
            border-radius: 0.5rem 0 0 0.5rem;
          }
          .@[40rem]\\:rounded-tr-none {
            border-top-right-radius: 0;
          }
          .@[40rem]\\:rounded-r-lg {
            border-radius: 0 0.5rem 0.5rem 0;
          }
           .@[40rem]\\:rounded-bl-none {
            border-bottom-left-radius: 0;
          }
          .@[40rem]\\:border-r-0 {
            border-right-width: 0;
          }
           .@[40rem]\\:border-l-0 {
            border-left-width: 0;
          }
           .@[40rem]\\:border-b-2 {
            border-bottom-width: 2px;
          }
           .@[40rem]\\:border-t-2 {
            border-top-width: 2px;
          }
          .@[40rem]\\:flex-grow {
            flex-grow: 1;
          }
          .@[40rem]\\:flex-col {
            flex-direction: column;
          }
          .@[40rem]\\:justify-center {
            justify-content: center;
          }
          .@[40rem]\\:justify-between {
            justify-content: space-between;
          }
          .@[40rem]\\:mt-0 {
            margin-top: 0;
          }
          .@[40rem]\\:mt-auto {
            margin-top: auto;
           }
        }
      `}</style>
    </main>
  );
}

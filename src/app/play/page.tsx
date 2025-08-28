'use client';

import { useState, useEffect, useTransition } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { CheckCircle2, XCircle, Loader2, RefreshCw } from 'lucide-react';
import { getNewQuestion, type Question } from '../actions';
import { cn } from '@/lib/utils';
import { useToast } from "@/hooks/use-toast";

export default function PlayPage() {
  const [question, setQuestion] = useState<Question | null>(null);
  const [nextQuestion, setNextQuestion] = useState<Question | null>(null);
  const [selectedAnswer, setSelectedAnswer] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const { toast } = useToast();

  const isAnswered = selectedAnswer !== null;
  const isCorrect = isAnswered && selectedAnswer === question?.card.name;

  const preloadNextQuestion = () => {
    // Don't preload if we already have one or if we are already loading
    if (nextQuestion || isPending) return;

    startTransition(async () => {
      try {
        const newQuestion = await getNewQuestion();
        setNextQuestion(newQuestion);
      } catch (error) {
         // Silently fail preloading
        console.error("Failed to preload next question:", error);
      }
    });
  }

  const showNextQuestion = () => {
    if (isPending && !nextQuestion) return;
    
    setSelectedAnswer(null);

    if (nextQuestion) {
      setQuestion(nextQuestion);
      setNextQuestion(null); // Clear the preloaded question
    } else {
      // Fallback to fetching a new one if preloading failed or hasn't finished
      setQuestion(null); // Show skeleton
      startTransition(async () => {
        try {
          const newQuestion = await getNewQuestion();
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

  useEffect(() => {
    // Initial load
    showNextQuestion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Preload the next question whenever the current one is displayed or answered
  useEffect(() => {
    if (question) {
      preloadNextQuestion();
    }
     // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [question]);

  const handleAnswerClick = (answer: string) => {
    if (isAnswered) return;
    setSelectedAnswer(answer);
  };

  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-4 bg-background">
      <div className="w-full max-w-4xl mx-auto grid md:grid-cols-2 gap-4 md:gap-8">
        {/* Left side: Pokédex */}
        <div className="relative bg-primary rounded-2xl md:rounded-br-none md:rounded-tr-2xl md:rounded-tl-2xl md:rounded-bl-2xl border-4 border-black shadow-2xl p-4 flex flex-col items-center">
            {/* Hinge */}
            <div className="absolute top-0 bottom-0 -right-4 w-4 bg-red-800 border-y-4 border-r-4 border-black z-10 hidden md:block">
                 <div className="h-1/3 border-b-2 border-black"></div>
                 <div className="h-1/3"></div>
            </div>

            {/* Top decorative elements */}
            <div className="w-full flex items-start gap-4 mb-4">
                <div className="w-16 h-16 bg-white rounded-full border-4 border-black flex items-center justify-center shadow-inner">
                    <div className="w-12 h-12 bg-cyan-400 rounded-full border-2 border-black shadow-md"></div>
                </div>
                <div className="flex gap-2 pt-2">
                    <div className="w-4 h-4 bg-red-500 rounded-full border-2 border-black"></div>
                    <div className="w-4 h-4 bg-yellow-400 rounded-full border-2 border-black"></div>
                    <div className="w-4 h-4 bg-green-500 rounded-full border-2 border-black"></div>
                </div>
            </div>

            {/* Card display */}
            <div className="aspect-[63/88] w-full max-w-xs bg-gray-800 rounded-lg shadow-inner flex items-center justify-center p-2">
                <div className="w-full h-full bg-black rounded relative">
                    {(isPending && !question) || !question ? (
                        <Skeleton className="w-full h-full rounded-lg" />
                    ) : (
                        question && (
                            <Image
                                src={question.card.imageUrl}
                                alt="Pokemon Card"
                                fill
                                priority
                                sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
                                className="object-contain rounded-lg transition-opacity duration-500"
                                data-ai-hint="pokemon card"
                            />
                        )
                    )}
                    {isPending && !question && (
                        <div className="absolute inset-0 bg-black/50 flex items-center justify-center rounded-lg">
                            <Loader2 className="h-12 w-12 animate-spin text-white" />
                        </div>
                    )}
                </div>
            </div>
             {/* Bottom decorative elements */}
             <div className="w-full flex justify-between items-center mt-4">
                <div className="w-8 h-8 bg-red-700 rounded-full border-2 border-black"></div>
                <div className="flex flex-col gap-1 items-center">
                    <div className="w-10 h-1.5 bg-gray-600 rounded-full"></div>
                    <div className="w-10 h-1.5 bg-gray-600 rounded-full"></div>
                    <div className="w-10 h-1.5 bg-gray-600 rounded-full"></div>
                </div>
            </div>
        </div>

        {/* Right side: Choices and controls */}
        <div className="bg-gray-200 dark:bg-gray-800 text-gray-900 dark:text-gray-100 rounded-2xl md:rounded-bl-none md:rounded-tl-none p-6 flex flex-col justify-center shadow-lg">
          <header className="text-center mb-6">
            <h1 className="text-3xl md:text-4xl font-bold font-headline tracking-tight text-gray-800 dark:text-gray-200">Who's That Pokémon?</h1>
          </header>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-6">
              {question ? (
                question.choices.map((choice) => {
                  const isSelected = selectedAnswer === choice;
                  const isTheCorrectAnswer = choice === question.card.name;

                  return (
                    <Button
                      key={choice}
                      onClick={() => handleAnswerClick(choice)}
                      disabled={isAnswered}
                      variant="secondary"
                      className={cn(
                        'h-auto py-3 px-4 justify-center text-center transition-all transform motion-safe:hover:scale-105',
                        'relative text-base',
                        'dark:bg-gray-700 dark:hover:bg-gray-600 dark:text-white',
                        isAnswered && 'opacity-70 motion-safe:hover:scale-100',
                        isSelected && 'opacity-100 scale-105 ring-2 ring-offset-2 ring-offset-gray-800',
                        isSelected && isCorrect && 'bg-green-500 text-white ring-green-400 hover:bg-green-500/90 dark:bg-green-600 dark:hover:bg-green-500',
                        isSelected && !isCorrect && 'bg-red-500 text-white ring-red-400 hover:bg-red-500/90 dark:bg-red-600 dark:hover:bg-red-500',
                        isAnswered && !isSelected && isTheCorrectAnswer && 'bg-green-500/50 text-white'
                      )}
                    >
                      <div className="flex items-center justify-center gap-3">
                        {isAnswered && isTheCorrectAnswer && <CheckCircle2 className="h-5 w-5 flex-shrink-0" />}
                        {isSelected && !isCorrect && <XCircle className="h-5 w-5 flex-shrink-0" />}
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

            <div className="mt-auto text-center">
              {isAnswered ? (
                <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                  {isCorrect ? (
                    <p className="text-xl font-semibold text-green-800 dark:text-green-300 bg-green-200 dark:bg-green-800/50 rounded-md py-2 px-4 inline-block">Correct!</p>
                  ) : (
                    <p className="text-xl font-semibold text-red-800 dark:text-red-200 bg-red-200 dark:bg-red-800/50 rounded-md py-2 px-4 inline-block">Not quite! The answer was {question?.card.name}.</p>
                  )}
                  <Button onClick={showNextQuestion} disabled={isPending && !nextQuestion} className="mt-4 w-full sm:w-auto" size="lg">
                    {isPending && !nextQuestion ? <Loader2 className="mr-2 h-5 w-5 animate-spin" /> : <RefreshCw className="mr-2 h-5 w-5" />}
                    Next Card
                  </Button>
                </div>
              ) : (
                <Button onClick={showNextQuestion} disabled={!question || (isPending && !nextQuestion)} className="w-full sm:w-auto" variant="outline">
                  {(isPending && !question) ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
                  New Card
                </Button>
              )}
          </div>
        </div>
      </div>
    </main>
  );
}

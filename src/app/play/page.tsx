'use client';

import { useState, useEffect, useTransition } from 'react';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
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
    <main className="flex min-h-screen flex-col items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-md mx-auto">
        <header className="text-center mb-8 relative">
          <h1 className="text-4xl font-bold font-headline tracking-tight text-primary">PokeGuess</h1>
          <p className="text-muted-foreground mt-2">Who's That Pokémon?</p>
        </header>

        <Card className="overflow-hidden shadow-2xl">
          <CardContent className="p-4 sm:p-6">
            <div className="aspect-[63/88] w-full relative mb-6">
              {(isPending && !question) || !question ? (
                <Skeleton className="w-full h-full rounded-lg" />
              ) : (
                question && (
                  <Image
                    src={question.card.imageUrl}
                    alt="Pokemon Card"
                    fill
                    priority
                    sizes="(max-width: 640px) 100vw, 448px"
                    className="object-contain rounded-lg shadow-md transition-opacity duration-500"
                    data-ai-hint="pokemon card"
                  />
                )
              )}
               {isPending && !question && (
                  <div className="absolute inset-0 bg-background/80 flex items-center justify-center rounded-lg">
                    <Loader2 className="h-12 w-12 animate-spin text-primary" />
                  </div>
                )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {question ? (
                question.choices.map((choice) => {
                  const isSelected = selectedAnswer === choice;
                  const isTheCorrectAnswer = choice === question.card.name;

                  return (
                    <Button
                      key={choice}
                      onClick={() => handleAnswerClick(choice)}
                      disabled={isAnswered}
                      className={cn(
                        'h-auto py-3 px-4 justify-start text-left transition-all transform motion-safe:hover:scale-105',
                        'relative text-base',
                        isAnswered && 'opacity-70 motion-safe:hover:scale-100',
                        isSelected && 'opacity-100 scale-105 ring-2 ring-offset-2',
                        isSelected && isCorrect && 'bg-accent text-accent-foreground ring-accent hover:bg-accent/90',
                        isSelected && !isCorrect && 'bg-destructive text-destructive-foreground ring-destructive hover:bg-destructive/90',
                        isAnswered && !isSelected && isTheCorrectAnswer && 'bg-accent/50 text-accent-foreground'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        {isAnswered && isTheCorrectAnswer && <CheckCircle2 className="h-5 w-5 flex-shrink-0" />}
                        {isSelected && !isCorrect && <XCircle className="h-5 w-5 flex-shrink-0" />}
                        <span className="flex-1">{choice}</span>
                      </div>
                    </Button>
                  );
                })
              ) : (
                Array.from({ length: 4 }).map((_, i) => (
                  <Skeleton key={i} className="h-[58px] w-full" />
                ))
              )}
            </div>
          </CardContent>
        </Card>
        
        <div className="mt-6 text-center">
            {isAnswered ? (
              <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
                {isCorrect ? (
                  <p className="text-xl font-semibold text-accent-foreground bg-accent/80 rounded-md py-2 px-4 inline-block">Correct!</p>
                ) : (
                  <p className="text-xl font-semibold text-destructive-foreground bg-destructive/90 rounded-md py-2 px-4 inline-block">Not quite! The answer was {question?.card.name}.</p>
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
    </main>
  );
}

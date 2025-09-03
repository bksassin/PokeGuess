
'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Users, LogIn, HelpCircle, Gamepad2, LogOut, Loader2, DownloadCloud, PlusSquare } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useAudio } from '@/hooks/use-audio.tsx';
import { useEffect, useState, useRef } from 'react';
import { syncCards } from '@/ai/flows/syncCards';
import { useToast } from '@/hooks/use-toast';
import { BADGE_TIERS } from '@/services/user';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { createEventAction } from './actions';


const LANDING_TRACKS = ['landing1'];

export default function LandingPage() {
  const { user, loading, signOut } = useAuth();
  const { playBackgroundMusic, stopBackgroundMusic } = useAudio();
  const [isSyncing, setIsSyncing] = useState(false);
  const [isCreatingEvent, setIsCreatingEvent] = useState(false);
  const { toast } = useToast();
  const musicStarted = useRef(false);

  useEffect(() => {
    // This effect now correctly handles starting and stopping music for the landing page.
    const handleFirstInteraction = () => {
      if (!musicStarted.current) {
        playBackgroundMusic(LANDING_TRACKS);
        musicStarted.current = true;
      }
      // Remove the event listener after the first interaction to avoid re-triggering.
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
    
    // Add event listeners for the first user interaction to comply with browser audio policies.
    window.addEventListener('click', handleFirstInteraction);
    window.addEventListener('keydown', handleFirstInteraction);

    // Cleanup function to stop music when the component unmounts (i.e., user navigates away)
    return () => {
      stopBackgroundMusic();
      window.removeEventListener('click', handleFirstInteraction);
      window.removeEventListener('keydown', handleFirstInteraction);
    };
  }, [playBackgroundMusic, stopBackgroundMusic]);

  const handleSync = async () => {
    setIsSyncing(true);
    toast({
      title: 'Starting Database Sync',
      description: 'Fetching all card sets from the Pokémon TCG database. This might take a minute...',
    });

    try {
      const result = await syncCards();
      if (result.success) {
        toast({
          title: 'Sync Successful!',
          description: `${result.cardsSynced} cards were added to your database.`,
        });
      } else {
        throw new Error(result.message);
      }
    } catch (error: any) {
      toast({
        title: 'Sync Failed',
        description: error.message || 'An unknown error occurred.',
        variant: 'destructive',
      });
    } finally {
      setIsSyncing(false);
    }
  };

  const handleCreateEvent = async () => {
    setIsCreatingEvent(true);
    const result = await createEventAction();
    if (result.success) {
        toast({
            title: 'Event Created',
            description: result.message,
        });
    } else {
        toast({
            title: 'Event Creation Failed',
            description: result.message,
            variant: 'destructive',
        });
    }
    setIsCreatingEvent(false);
  };


  return (
    <main className="relative min-h-screen w-full">
      <Image
        src="/images/landing-background.jpg"
        alt="Pokemon background"
        fill
        priority
        className="object-cover"
        data-ai-hint="pokemon background"
      />
      <div className="absolute inset-0 bg-blue-300/60" />
      <div className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center p-4 text-center">
        <div className="w-full max-w-md rounded-xl bg-slate-100/20 p-4 shadow-2xl backdrop-blur-sm md:p-8">
          <div className="flex justify-center">
            <Image
              src="/images/logo2.png?v=2"
              alt="Who's That Pokémon? title"
              width={400}
              height={150}
              className="object-contain landscape:w-64 rounded"
              data-ai-hint="pokemon logo"
            />
          </div>
          <p className="mt-4 text-lg font-semibold text-black md:text-2xl">
            A Pokémon Card Trivia Game
          </p>
          <p className="mt-2 text-base text-black md:text-xl">
            Test your Pokémon knowledge and become the ultimate trainer!
          </p>

          <div className="mt-6 flex flex-col items-center justify-center gap-4">
            {loading ? (
              <div className="flex h-36 items-center justify-center">
                  <Loader2 className="h-8 w-8 animate-spin text-black" />
              </div>
            ) : user ? (
              <div className="grid w-full grid-cols-1 gap-3 landscape:grid-cols-2">
                 <Link href="/play" className="w-full landscape:col-span-2">
                  <Button size="lg" className="w-full">
                    <Gamepad2 />
                    Play Now
                  </Button>
                </Link>
                 <Dialog>
                  <DialogTrigger asChild className="w-full">
                    <Button size="lg" variant="outline" className="w-full">
                      <HelpCircle />
                      How to Play
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[425px]">
                    <DialogHeader>
                      <DialogTitle>How to Play</DialogTitle>
                      <DialogDescription>
                        Become the ultimate Pokémon Master by testing your knowledge!
                      </DialogDescription>
                    </DialogHeader>
                    <div className="py-4 text-left text-sm">
                      <ul className="list-inside list-disc space-y-2">
                        <li><strong>The Goal:</strong> Identify the Pokémon from its blurred card image. You get two guesses per card!</li>
                        <li><strong>Scoring:</strong>
                          <ul className="list-inside list-[circle] pl-4 mt-1 space-y-1">
                              <li>Correct on 1st try: <span className="font-bold text-green-500">+50 points</span></li>
                              <li>Correct on 2nd try: <span className="font-bold text-green-500">+25 points</span></li>
                              <li>Guess incorrectly twice and you lose one of your three lives!</li>
                          </ul>
                        </li>
                         <li><strong>Stuck? Use power-ups!</strong>
                          <ul className="list-inside list-[circle] pl-4 mt-1 space-y-1">
                            <li><strong>Hint:</strong> Reveal the Pokémon's type for <span className="font-bold text-yellow-500">-20 points</span>.</li>
                            <li><strong>Skip:</strong> Get a new card for <span className="font-bold text-yellow-500">-100 points</span>.</li>
                          </ul>
                        </li>
                        <li>
                            <strong>Earn Badges:</strong> The more cards you complete, the more badges you'll earn.
                            <div className="mt-2 flex flex-col gap-2">
                                {BADGE_TIERS.map(badge => (
                                    <div key={badge.name} className="flex items-center gap-2">
                                        <div className="relative overflow-hidden rounded-full">
                                            <Badge variant="outline" className={cn("w-28 justify-center", badge.color)}>
                                                {badge.name}
                                            </Badge>
                                            <div className="pointer-events-none absolute inset-0 animate-background-shimmer bg-[linear-gradient(110deg,transparent,45%,rgba(255,255,255,0.5),55%,transparent)] bg-[length:250%_100%]" />
                                        </div>
                                        <span className="text-xs text-muted-foreground">= {badge.rounds} Cards</span>
                                    </div>
                                ))}
                            </div>
                        </li>
                        <li><strong>Save Your Progress:</strong> Sign in with your email or Google to save your high score, track your stats, and compete on the highscore list!</li>
                      </ul>
                    </div>
                    <DialogFooter>
                      <DialogClose asChild>
                        <Button>Got it!</Button>
                      </DialogClose>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
                <Button size="lg" variant="secondary" className="w-full" onClick={signOut}>
                  <LogOut />
                  Sign Out
                </Button>
              </div>
            ) : (
              <div className="grid w-full grid-cols-1 gap-3 landscape:grid-cols-2">
                <Link href="/login" className="w-full">
                  <Button size="lg" className="w-full">
                    <LogIn />
                    Login / Sign Up
                  </Button>
                </Link>
                <Dialog>
                  <DialogTrigger asChild className="w-full">
                    <Button size="lg" variant="outline" className="w-full">
                      <HelpCircle />
                      How to Play
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-[425px]">
                     <DialogHeader>
                      <DialogTitle>How to Play</DialogTitle>
                      <DialogDescription>
                        Become the ultimate Pokémon Master by testing your knowledge!
                      </DialogDescription>
                    </DialogHeader>
                    <div className="py-4 text-left text-sm">
                       <ul className="list-inside list-disc space-y-2">
                        <li><strong>The Goal:</strong> Identify the Pokémon from its blurred card image. You get two guesses per card!</li>
                        <li><strong>Scoring:</strong>
                          <ul className="list-inside list-[circle] pl-4 mt-1 space-y-1">
                              <li>Correct on 1st try: <span className="font-bold text-green-500">+50 points</span></li>
                              <li>Correct on 2nd try: <span className="font-bold text-green-500">+25 points</span></li>
                              <li>Guess incorrectly twice and you lose one of your three lives!</li>
                          </ul>
                        </li>
                         <li><strong>Stuck? Use power-ups!</strong>
                          <ul className="list-inside list-[circle] pl-4 mt-1 space-y-1">
                            <li><strong>Hint:</strong> Reveal the Pokémon's type for <span className="font-bold text-yellow-500">-20 points</span>.</li>
                            <li><strong>Skip:</strong> Get a new card for <span className="font-bold text-yellow-500">-100 points</span>.</li>
                          </ul>
                        </li>
                        <li>
                            <strong>Earn Badges:</strong> The more cards you complete, the more badges you'll earn.
                            <div className="mt-2 flex flex-col gap-2">
                                {BADGE_TIERS.map(badge => (
                                    <div key={badge.name} className="flex items-center gap-2">
                                        <div className="relative overflow-hidden rounded-full">
                                            <Badge variant="outline" className={cn("w-28 justify-center", badge.color)}>
                                                {badge.name}
                                            </Badge>
                                             <div className="pointer-events-none absolute inset-0 animate-background-shimmer bg-[linear-gradient(110deg,transparent,45%,rgba(255,255,255,0.5),55%,transparent)] bg-[length:250%_100%]" />
                                        </div>
                                        <span className="text-xs text-muted-foreground">= {badge.rounds} Cards</span>
                                    </div>
                                ))}
                            </div>
                        </li>
                        <li><strong>Save Your Progress:</strong> Sign in with your email or Google to save your high score, track your stats, and compete on the highscore list!</li>
                      </ul>
                    </div>
                    <DialogFooter>
                      <DialogClose asChild>
                        <Button>Got it!</Button>
                      </DialogClose>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
                <Link href="/play" className="w-full landscape:col-span-2">
                  <Button size="lg" className="w-full">
                    <Users />
                    Play as Guest
                  </Button>
                </Link>
              </div>
            )}
          </div>
          <div className="mt-6 border-t border-slate-400/50 pt-4 flex justify-between">
              <Button onClick={handleSync} disabled={isSyncing} variant="outline" size="sm">
                {isSyncing ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <DownloadCloud className="mr-2 h-4 w-4" />
                )}
                {isSyncing ? 'Syncing...' : 'Sync Card DB'}
              </Button>
               <Button onClick={handleCreateEvent} disabled={isCreatingEvent} variant="outline" size="sm">
                {isCreatingEvent ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <PlusSquare className="mr-2 h-4 w-4" />
                )}
                {isCreatingEvent ? 'Creating...' : 'Create Test Event'}
              </Button>
            </div>
        </div>
      </div>
    </main>
  );
}

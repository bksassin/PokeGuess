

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
import { Users, LogIn, HelpCircle, Gamepad2, LogOut, Loader2, CalendarDays, PlusSquare } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useAudio } from '@/hooks/use-audio.tsx';
import { useEffect, useRef } from 'react';
import { BADGE_TIERS } from '@/services/user';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Separator } from '@/components/ui/separator';

const LANDING_TRACKS = ['landing1'];

const PokeballIcon = (props: React.SVGProps<SVGSVGElement>) => (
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
        <path d="M12 2a10 10 0 0 0-10 10h20a10 10 0 0 0-10-10z" fill={'#dc2626'} stroke={'#1f2937'} />
        <path d="M12 22a10 10 0 0 1-10-10h20a10 10 0 0 1-10 10z" fill={'white'} stroke={'#1f2937'} />
        <line x1="2" y1="12" x2="22" y2="12" stroke={'#1f2937'} />
        <circle cx="12" cy="12" r="3" fill={'white'} stroke={'#1f2937'} />
      </g>
    </svg>
);


const HowToPlayContent = () => (
    <>
        <DialogHeader>
            <DialogTitle>How to Play</DialogTitle>
            <DialogDescription>
                Become the ultimate Pokémon Master by testing your knowledge!
            </DialogDescription>
        </DialogHeader>
        <div className="py-4 text-left text-sm space-y-4">
            <div>
                <h4 className="font-bold mb-2">The Goal</h4>
                <p>Identify the Pokémon from its blurred card image. You get two guesses per card!</p>
            </div>
            <Separator />
            <div>
                <h4 className="font-bold mb-2">Scoring</h4>
                <ul className="list-inside list-disc space-y-1">
                    <li>Correct on 1st try: <span className="font-bold text-green-500">+50 points</span></li>
                    <li>Correct on 2nd try: <span className="font-bold text-green-500">+25 points</span></li>
                    <li className="flex items-center gap-1.5">Two misses: Lose one of your three lives <div className="flex items-center gap-0.5"><PokeballIcon className="h-3.5 w-3.5" /><PokeballIcon className="h-3.5 w-3.5" /><PokeballIcon className="h-3.5 w-3.5" /></div></li>
                </ul>
            </div>
            <Separator />
            <div>
                <h4 className="font-bold mb-2">Stuck? Use Power-ups!</h4>
                 <ul className="list-inside list-disc space-y-1">
                    <li><strong>Hint:</strong> Reveal the Pokémon's type for <span className="font-bold text-yellow-500">-20 points</span>.</li>
                    <li><strong>Skip</strong> – Swap for a new card for <span className="font-bold text-yellow-500">-100 points</span>.</li>
                </ul>
            </div>
            <Separator />
            <div>
                <h4 className="font-bold mb-2">Earn Badges</h4>
                <p className="mb-2 text-muted-foreground">Earn badges to show how many Pokémon you've made it through!</p>
                <div className="flex flex-col gap-2">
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
            </div>
             <Separator />
              <div>
                <h4 className="font-bold mb-2 flex items-center gap-2"><PlusSquare className="w-4 h-4" /> Catch Pokémon</h4>
                <p>After a correct guess, you might have the option to "Catch" the Pokémon!</p>
                 <ul className="list-inside list-disc space-y-1 mt-2">
                    <li>Catching Pokémon is unlocked by earning badges.</li>
                    <li>Higher badges increase your Pokémon storage limit.</li>
                    <li>View caught Pokémon in your Profile and set them as your avatar!</li>
                 </ul>
            </div>
             <Separator />
             <div>
                <h4 className="font-bold mb-2 flex items-center gap-2"><CalendarDays className="w-4 h-4" /> Events</h4>
                <ul className="list-inside list-disc space-y-1">
                    <li>Compete in special events held throughout the year!</li>
                    <li>Leaderboards reset for each event.</li>
                    <li>The Top 3 players win exclusive prizes.</li>
                    <li>Stay tuned for announcements on upcoming competitions.</li>
                </ul>
            </div>
             <Separator />
             <div>
                <h4 className="font-bold mb-2">Save & Compete</h4>
                 <p className="mb-2">Sign in with email to:</p>
                 <ul className="list-inside list-disc space-y-1">
                    <li>Earn badges & Catch Pokémon</li>
                    <li>Track your stats</li>
                    <li>Compete on the high score list and events!</li>
                 </ul>
            </div>
        </div>
        <DialogFooter>
            <DialogClose asChild>
                <Button>Got it!</Button>
            </DialogClose>
        </DialogFooter>
    </>
);


export default function LandingPage() {
  const { user, loading, signOut } = useAuth();
  const { playBackgroundMusic, stopBackgroundMusic } = useAudio();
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
              src="/images/main-logo.png"
              alt="PokéGuess Logo"
              width={400}
              height={150}
              className="object-contain landscape:w-64 rounded"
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
                    <HowToPlayContent />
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
                    <HowToPlayContent />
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
        </div>
      </div>
    </main>
  );
}

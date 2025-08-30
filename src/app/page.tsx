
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
import { Users, LogIn, HelpCircle, Gamepad2, LogOut, Loader2 } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';

export default function LandingPage() {
  const { user, loading, signOut } = useAuth();

  return (
    <main className="relative min-h-screen w-full">
      <Image
        src="https://firebasestorage.googleapis.com/v0/b/pokeguess-601ax.firebasestorage.app/o/homepage-background.jpg?alt=media&token=2b05b56e-7629-4b4b-86cb-6dfc1926c49f"
        alt="Pokemon background"
        fill
        className="object-cover"
        data-ai-hint="pokemon background"
      />
      <div className="absolute inset-0 bg-blue-300/60" />
      <div className="relative z-10 flex min-h-screen w-full flex-col items-center justify-center p-4 text-center">
        <div className="w-full max-w-md rounded-xl bg-slate-100/20 p-8 shadow-2xl backdrop-blur-sm">
          <div className="flex justify-center">
            <Image
              src="https://firebasestorage.googleapis.com/v0/b/pokeguess-601ax.firebasestorage.app/o/pkemon-title.png?alt=media&token=fa26c4a3-2603-478d-9f07-b438bac949a3"
              alt="Who's That Pokémon? title"
              width={400}
              height={150}
              className="object-contain"
              data-ai-hint="pokemon logo"
            />
          </div>
          <p className="mt-4 text-2xl font-semibold text-black">
            A Pokémon Card Trivia Game
          </p>
          <p className="mt-2 text-xl text-black">
            Test your Pokémon knowledge and become the ultimate trainer!
          </p>

          <div className="mt-8 flex flex-col items-center justify-center gap-4">
            {loading ? (
              <div className="flex justify-center items-center h-36">
                  <Loader2 className="h-8 w-8 animate-spin text-black" />
              </div>
            ) : user ? (
              <>
                 <Link href="/play" className="w-full">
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
                        The ultimate test of a Pokémon Master is to identify a Pokémon from its card alone!
                      </DialogDescription>
                    </DialogHeader>
                    <div className="py-4 text-left">
                      <ul className="list-disc list-inside space-y-2">
                        <li>A Pokémon card image will be shown, but it will be blurred.</li>
                        <li>You will have four choices to guess the Pokémon's name. You get two tries per card!</li>
                        <li>Guess correctly on your first try to earn <strong>50 points</strong>.</li>
                        <li>A correct guess on your second try earns you <strong>25 points</strong>.</li>
                        <li>If you guess incorrectly twice, you lose one of your three lives. The game ends when you run out of lives!</li>
                        <li>Stuck? Use a <strong>Hint</strong> to reveal the Pokémon's type for <strong>-20 points</strong>.</li>
                        <li>Don't know the card at all? Use <strong>Skip</strong> to get a new card for <strong>-100 points</strong>.</li>
                        <li>Sign in to save your high score and see how you rank against other trainers!</li>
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
              </>
            ) : (
              <>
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
                        The ultimate test of a Pokémon Master is to identify a Pokémon from its card alone!
                      </DialogDescription>
                    </DialogHeader>
                    <div className="py-4 text-left">
                      <ul className="list-disc list-inside space-y-2">
                        <li>A Pokémon card image will be shown, but it will be blurred.</li>
                        <li>You will have four choices to guess the Pokémon's name. You get two tries per card!</li>
                        <li>Guess correctly on your first try to earn <strong>50 points</strong>.</li>
                        <li>A correct guess on your second try earns you <strong>25 points</strong>.</li>
                        <li>If you guess incorrectly twice, you lose one of your three lives. The game ends when you run out of lives!</li>
                        <li>Stuck? Use a <strong>Hint</strong> to reveal the Pokémon's type for <strong>-20 points</strong>.</li>
                        <li>Don't know the card at all? Use <strong>Skip</strong> to get a new card for <strong>-100 points</strong>.</li>
                        <li>Sign in to save your high score and see how you rank against other trainers!</li>
                      </ul>
                    </div>
                    <DialogFooter>
                      <DialogClose asChild>
                        <Button>Got it!</Button>
                      </DialogClose>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
                <Link href="/play" className="w-full">
                  <Button size="lg" className="w-full">
                    <Users />
                    Play as Guest
                  </Button>
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}


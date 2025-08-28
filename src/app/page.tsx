'use client';

import Link from 'next/link';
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
import { Users, LogIn, HelpCircle } from 'lucide-react';

export default function LandingPage() {
  return (
    <main className="flex min-h-screen w-full flex-col items-center justify-center bg-[#E0F7FA] p-4 text-center">
      <div className="max-w-md">
        <h1 className="text-4xl font-extrabold tracking-tight text-slate-800 sm:text-5xl">
          Who's That Pokémon?
        </h1>
        <p className="mt-4 text-lg text-slate-600">
          A Pokémon Card Trivia Game
        </p>
        <p className="mt-2 text-sm text-slate-500">
          Test your Pokémon knowledge and become the ultimate trainer!
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-4">
          <Link href="/play" className="w-full">
            <Button size="lg" className="w-full">
              <Users />
              Play as Guest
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
                  Here are the rules and instructions for the game.
                </DialogDescription>
              </DialogHeader>
              <div className="py-4 text-left">
                <ul className="list-disc list-inside space-y-2">
                  <li>A Pokémon card image will be displayed.</li>
                  <li>
                    You will have four choices to guess the Pokémon's name.
                  </li>
                  <li>Select the name you think is correct.</li>
                  <li>
                    The result will be shown, and you can proceed to the next
                    card.
                  </li>
                  <li>Have fun becoming a Pokémon Master!</li>
                </ul>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button>Got it!</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
          </Dialog>
          <Button size="lg" disabled className="w-full">
            <LogIn />
            Login / Sign Up
          </Button>
        </div>
      </div>
    </main>
  );
}

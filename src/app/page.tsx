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
    <main className="flex min-h-screen flex-col items-center justify-center p-8 text-center bg-background">
      <div className="max-w-2xl">
        <h1 className="text-5xl font-bold tracking-tight text-primary sm:text-6xl font-headline">
          Who's That Pokémon?
        </h1>
        <p className="mt-6 text-lg leading-8 text-muted-foreground">
          A Pokémon Card Trivia Game
        </p>
        <p className="mt-2 text-md leading-8 text-muted-foreground/80">
          Test your Pokémon knowledge and become the ultimate trainer!
        </p>
        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <Button size="lg" disabled>
            <LogIn className="mr-2" />
            Login / Sign Up
          </Button>
          <Link href="/play" passHref>
            <Button size="lg" asChild>
              <a>
                <Users className="mr-2" />
                Play as Guest
              </a>
            </Button>
          </Link>
          <Dialog>
            <DialogTrigger asChild>
              <Button size="lg" variant="outline">
                <HelpCircle className="mr-2" />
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
        </div>
      </div>
    </main>
  );
}

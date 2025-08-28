'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/button';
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
          <Button size="lg" variant="outline" disabled>
            <HelpCircle className="mr-2" />
            How to Play
          </Button>
        </div>
      </div>
    </main>
  );
}

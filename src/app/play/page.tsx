
'use client';

import PokemonGame from './game';
import PokemonGameMobile from './game-mobile'; // Import the new mobile component
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Menu, Trophy, Info, LogIn, LogOut, User, Loader2, Award, Star, GitBranch } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useIsMobile } from '@/hooks/use-mobile'; // Import the new hook
import { useState, useEffect } from 'react';
import { getOrCreateUser, getUserProfile, getHighScores, type UserProfileWithBadges, BADGE_TIERS } from '@/services/user';
import { getActiveEventDetails, type EventScore, type Event } from '@/services/events';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import {getRandomCardsFromFirestore} from "@/services/pokemon";
import { sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import Image from 'next/image';
import { Card, CardContent } from '@/components/ui/card';

const EventCountdown = ({ endDate }: { endDate: any }) => {
  const [timeLeft, setTimeLeft] = useState({
    days: 0,
    hours: 0,
    minutes: 0,
    seconds: 0,
  });

  useEffect(() => {
    if (!endDate) return;

    const interval = setInterval(() => {
      const now = new Date();
      // Convert the date string from props into a Date object
      const end = new Date(endDate);
      const difference = end.getTime() - now.getTime();

      if (difference > 0) {
        const days = Math.floor(difference / (1000 * 60 * 60 * 24));
        const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
        const minutes = Math.floor((difference / 1000 / 60) % 60);
        const seconds = Math.floor((difference / 1000) % 60);
        setTimeLeft({ days, hours, minutes, seconds });
      } else {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0 });
        clearInterval(interval);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [endDate]);

  const formatTime = (time: number) => time.toString().padStart(2, '0');

  return (
    <div className="text-center my-2">
      <p className="text-sm text-muted-foreground mb-1">Event ends in:</p>
      <div className="flex justify-center items-center gap-2 font-mono text-lg font-bold text-primary">
        <div>{formatTime(timeLeft.days)}<span className="text-xs">D</span></div>
        <div>:</div>
        <div>{formatTime(timeLeft.hours)}<span className="text-xs">H</span></div>
        <div>:</div>
        <div>{formatTime(timeLeft.minutes)}<span className="text-xs">M</span></div>
        <div>:</div>
        <div>{formatTime(timeLeft.seconds)}<span className="text-xs">S</span></div>
      </div>
    </div>
  );
};


function PlayPageHeader() {
  const { user, loading, signOut } = useAuth();
  const [openDialog, setOpenDialog] = useState<string | null>(null);
  const [userProfile, setUserProfile] = useState<UserProfileWithBadges | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [highScores, setHighScores] = useState<UserProfileWithBadges[]>([]);
  const [highScoresLoading, setHighScoresLoading] = useState(false);
  const [activeEvent, setActiveEvent] = useState<Event | null>(null);
  const [competitionScores, setCompetitionScores] = useState<EventScore[]>([]);
  const [competitionLoading, setCompetitionLoading] = useState(false);
  const [isSendingReset, setIsSendingReset] = useState(false);
  const { toast } = useToast();
  
  useEffect(() => {
    async function fetchDialogData() {
      // Always fetch user profile if logged in for avatar
      if (user && !userProfile) {
        setProfileLoading(true);
        await getOrCreateUser(user);
        const profile = await getUserProfile(user.uid);
        setUserProfile(profile);
        setProfileLoading(false);
      }
      if (openDialog === 'highscores') {
        setHighScoresLoading(true);
        const scores = await getHighScores();
        setHighScores(scores);
        setHighScoresLoading(false);
      }
       if (openDialog === 'competitions') {
        setCompetitionLoading(true);
        const { event, scores } = await getActiveEventDetails();
        setActiveEvent(event);
        setCompetitionScores(scores);
        setCompetitionLoading(false);
      }
    }

     // Fetch active event for menu item name on component mount
    async function fetchActiveEventName() {
        if (!activeEvent) {
             const { event } = await getActiveEventDetails();
             setActiveEvent(event);
        }
    }

    fetchActiveEventName();

    if(openDialog) {
        fetchDialogData();
    }
  }, [user, openDialog, userProfile, activeEvent]);

  const handleSignOut = async () => {
    try {
      await signOut();
      setUserProfile(null);
      setOpenDialog(null); // Close any open dialogs on sign out
    } catch (error) {
      console.error("Error signing out:", error);
    }
  }
  
  const handlePasswordReset = async () => {
    if (!user || !user.email) {
        toast({ title: "Error", description: "You must be signed in with an email to reset your password.", variant: "destructive" });
        return;
    }
    setIsSendingReset(true);
    try {
        await sendPasswordResetEmail(auth, user.email);
        toast({ title: "Email Sent", description: "A password reset link has been sent to your email." });
    } catch (error: any) {
        toast({ title: "Error", description: error.message, variant: "destructive" });
    } finally {
        setIsSendingReset(false);
    }
  };


  const renderProfileContent = () => {
    const mainContent = (
        <>
            {loading || profileLoading ? (
                 <div className="py-4 space-y-4">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                        <Skeleton className="h-20 w-20 rounded-full" />
                        <div className="space-y-2">
                        <Skeleton className="h-4 w-32" />
                        <Skeleton className="h-4 w-48" />
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <Skeleton className="h-24 w-full" />
                        <Skeleton className="h-24 w-full" />
                    </div>
                 </div>
            ) : !user || !userProfile ? (
                 <DialogDescription>
                    Sign in to view your profile and save your progress.
                 </DialogDescription>
            ) : (
                <div className="py-4 space-y-4">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                        <Avatar className="h-20 w-20">
                        <AvatarImage src={userProfile.photoURL || undefined} alt={userProfile.displayName || 'User'} data-ai-hint="avatar placeholder" />
                        <AvatarFallback>{userProfile.displayName?.[0] || userProfile.email?.[0] || 'U'}</AvatarFallback>
                        </Avatar>
                        <div className="space-y-1">
                        <h3 className="text-lg font-semibold">{userProfile.displayName || 'User'}</h3>
                        <p className="text-sm text-muted-foreground break-all">
                            {userProfile.email}
                        </p>
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div className="rounded-lg border p-4">
                        <p className="text-sm text-muted-foreground">High Score</p>
                        <p className="text-2xl font-bold">{userProfile.highScore || 0}</p>
                        </div>
                        <div className="rounded-lg border p-4">
                        <p className="text-sm text-muted-foreground">Highest Card Count</p>
                        <p className="text-2xl font-bold">{userProfile.roundsPlayed || 0}</p>
                        </div>
                    </div>
                    <div>
                        <h4 className="text-md font-semibold mb-2">Highest Badge</h4>
                        <div className="flex flex-wrap gap-2">
                        {userProfile.badges?.length > 0 ? userProfile.badges.map(badge => (
                            <div key={badge.name} className="relative overflow-hidden rounded-full">
                                <Badge variant="outline" className={cn("w-28 justify-center", badge.color)}>
                                    {badge.name}
                                </Badge>
                                <div className="pointer-events-none absolute inset-0 animate-background-shimmer bg-[linear-gradient(110deg,transparent,45%,rgba(255,255,255,0.5),55%,transparent)] bg-[length:250%_100%]" />
                            </div>
                        )) : <p className="text-sm text-muted-foreground">No badges yet. Keep playing!</p>}
                        </div>
                    </div>
                     {user.providerData.some(p => p.providerId === 'password') && (
                        <Button variant="outline" className="w-full" onClick={handlePasswordReset} disabled={isSendingReset}>
                            {isSendingReset && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                            Send Password Reset Email
                        </Button>
                     )}
                </div>
            )}
        </>
    );

    const footer = loading || profileLoading ? null : !user || !userProfile ? (
        <DialogFooter className="sm:justify-start">
             <DialogClose asChild>
                <Link href="/login">
                    <Button>Sign In / Sign Up</Button>
                </Link>
             </DialogClose>
        </DialogFooter>
    ) : (
         <DialogFooter>
            <DialogClose asChild>
                <Button>Close</Button>
            </DialogClose>
         </DialogFooter>
    );

    return (
        <>
            <DialogHeader>
                <DialogTitle>Profile</DialogTitle>
            </DialogHeader>
            {mainContent}
            {footer}
        </>
    );
  };
  
    const renderCompetitionsContent = () => {
    const getRankIcon = (rank: number) => {
      if (rank === 1) return <Star className="h-5 w-5 text-yellow-400 fill-yellow-400" />;
      if (rank === 2) return <Star className="h-5 w-5 text-slate-400 fill-slate-400" />;
      if (rank === 3) return <Star className="h-5 w-5 text-orange-500 fill-orange-500" />;
      return <span className="text-sm font-bold w-5 text-center">{rank}</span>;
    };

    const prizes = [
        { rank: 1, text: "PSA 10 Pikachu + 3x Booster Pack" },
        { rank: 2, text: "PSA 8 Pikachu + 2x booster packs" },
        { rank: 3, text: "Rare ungraded card + 1 booster pack" },
    ];
    
    return (
      <>
        <DialogHeader>
          <DialogTitle>{activeEvent?.name || 'Event Highscores'}</DialogTitle>
          <DialogDescription>Top trainers in the current event. Good luck!</DialogDescription>
        </DialogHeader>

        {activeEvent?.endDate && <EventCountdown endDate={activeEvent.endDate} />}
        
        <div className="my-4">
            <h3 className="font-bold text-lg mb-2 text-center">Prizes</h3>
            <div className="space-y-2">
                 {prizes.map(({rank, text}) => (
                    <Card key={rank} className={cn(
                        "transition-colors text-sm",
                         rank === 1 && "bg-yellow-400/10 border-yellow-400/20",
                         rank === 2 && "bg-slate-400/10 border-slate-400/20",
                         rank === 3 && "bg-orange-500/10 border-orange-500/20"
                    )}>
                        <CardContent className="p-2">
                            <div className="flex items-center gap-3">
                                <div className="flex items-center justify-center w-5">{getRankIcon(rank)}</div>
                                <p>{text}</p>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>
        </div>

         <div className="py-4">
          {competitionLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                 <div key={i} className="flex items-center gap-4 p-2">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="flex-1 space-y-1">
                        <Skeleton className="h-4 w-2/3" />
                    </div>
                    <Skeleton className="h-4 w-12" />
                 </div>
              ))}
            </div>
          ) : competitionScores.length > 0 ? (
            <ul className="space-y-2">
              {competitionScores.map((scoreUser, index) => {
                const rank = index + 1;
                return (
                  <li key={scoreUser.uid} 
                      className={cn(
                        "flex items-center gap-4 p-2 rounded-lg transition-colors",
                        rank === 1 && "bg-yellow-400/10 border border-yellow-400/20",
                        rank === 2 && "bg-slate-400/10 border border-slate-400/20",
                        rank === 3 && "bg-orange-500/10 border border-orange-500/20"
                      )}
                  >
                    <div className="flex items-center justify-center w-6">{getRankIcon(rank)}</div>
                    <Avatar className="h-9 w-9">
                        <AvatarImage src={scoreUser.photoURL || ''} alt={scoreUser.displayName || 'User'} />
                        <AvatarFallback>{scoreUser.displayName?.[0] || 'U'}</AvatarFallback>
                    </Avatar>
                    <div className="flex-1">
                      <p className="font-medium">{scoreUser.displayName}</p>
                    </div>
                    <p className="font-bold">{scoreUser.score}</p>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="text-center text-muted-foreground">No scores yet for this event. Be the first to post!</p>
          )}
        </div>
        
         <DialogFooter className="mt-4">
            <DialogClose asChild>
                <Button>Close</Button>
            </DialogClose>
         </DialogFooter>
      </>
    );
  };

  const renderHighScoresContent = () => {
    return (
      <>
        <DialogHeader>
          <DialogTitle>Top Trainers</DialogTitle>
          <DialogDescription>See who has the highest scores in PokéGuess!</DialogDescription>
        </DialogHeader>
        <div className="py-4">
          {highScoresLoading ? (
            <div className="space-y-2">
              {Array.from({ length: 5 }).map((_, i) => (
                 <div key={i} className="flex items-center gap-4 p-2">
                    <Skeleton className="h-10 w-10 rounded-full" />
                    <div className="flex-1 space-y-1">
                        <Skeleton className="h-4 w-2/3" />
                    </div>
                    <Skeleton className="h-4 w-12" />
                 </div>
              ))}
            </div>
          ) : highScores.length > 0 ? (
            <Table>
                <TableHeader>
                    <TableRow>
                    <TableHead className="w-[50px]">Rank</TableHead>
                    <TableHead>Trainer</TableHead>
                    <TableHead className="text-right">Score</TableHead>
                    <TableHead className="text-right hidden sm:table-cell">Cards Guessed</TableHead>
                    </TableRow>
                </TableHeader>
                <TableBody>
                    {highScores.map((scoreUser, index) => (
                    <TableRow key={scoreUser.uid}>
                        <TableCell className="font-medium">{index + 1}</TableCell>
                        <TableCell>
                            <div className="flex items-center gap-3">
                                <Avatar className="h-9 w-9">
                                    <AvatarImage src={scoreUser.photoURL || ''} alt={scoreUser.displayName || 'User'} />
                                    <AvatarFallback>{scoreUser.displayName?.[0] || 'U'}</AvatarFallback>
                                </Avatar>
                                <div>
                                    <p className="font-medium">{scoreUser.displayName}</p>
                                    <div className="flex flex-wrap gap-1 mt-1">
                                        {scoreUser.badges?.map(badge => (
                                             <div key={badge.name} className="relative overflow-hidden rounded-full">
                                                <Badge variant="outline" className={cn(badge.color)}>{badge.name}</Badge>
                                                <div className="pointer-events-none absolute inset-0 animate-background-shimmer bg-[linear-gradient(110deg,transparent,45%,rgba(255,255,255,0.5),55%,transparent)] bg-[length:250%_100%]" />
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            </div>
                        </TableCell>
                        <TableCell className="text-right font-bold">{scoreUser.highScore}</TableCell>
                        <TableCell className="text-right hidden sm:table-cell">{scoreUser.roundsPlayed}</TableCell>
                    </TableRow>
                    ))}
                </TableBody>
            </Table>
          ) : (
            <p className="text-center text-muted-foreground">No high scores yet. Be the first!</p>
          )}
        </div>
         <DialogFooter>
            <DialogClose asChild>
                <Button>Close</Button>
            </DialogClose>
         </DialogFooter>
      </>
    );
  };
  
    const renderHowToPlayContent = () => (
      <>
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
      </>
  );


  return (
     <header className="top-0 left-0 right-0 z-50 flex items-center justify-between px-2 bg-gray-900/50 backdrop-blur-sm h-12">
        <Link href="/" className="flex items-center gap-2">
            <Image src="/images/logo2.svg" alt="PokéGuess Logo" width={140} height={40} className="object-contain" />
        </Link>
        <Dialog open={!!openDialog} onOpenChange={(isOpen) => !isOpen && setOpenDialog(null)}>
            <div className="flex items-center gap-2">
                 { !loading && user && userProfile && (
                     <button onClick={() => setOpenDialog('profile')}>
                        <Avatar className="h-8 w-8">
                            <AvatarImage src={userProfile.photoURL || ''} alt={userProfile.displayName || 'User'} />
                            <AvatarFallback>{userProfile.displayName?.[0] || 'U'}</AvatarFallback>
                        </Avatar>
                     </button>
                 )}
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" size="icon">
                        {loading ? <Loader2 className="h-6 w-6 animate-spin text-white" /> : <Menu className="h-6 w-6 text-white" />}
                            <span className="sr-only">Open user menu</span>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end" className="w-56">
                        <DropdownMenuItem onSelect={() => setOpenDialog('profile')}>
                            <User className="mr-2 h-4 w-4" />
                            <span>Profile</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setOpenDialog('highscores')}>
                            <Trophy className="mr-2 h-4 w-4" />
                            <span>Highscores</span>
                        </DropdownMenuItem>
                        {activeEvent && (
                          <DropdownMenuItem onSelect={() => setOpenDialog('competitions')}>
                            <Award className="mr-2 h-4 w-4" />
                            <span>{activeEvent.name}</span>
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuItem onSelect={() => setOpenDialog('how-to-play')}>
                            <Info className="mr-2 h-4 w-4" />
                            <span>How to Play</span>
                        </DropdownMenuItem>
                        <DropdownMenuItem onSelect={() => setOpenDialog('about')}>
                            <Info className="mr-2 h-4 w-4" />
                            <span>About</span>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        {user ? (
                        <DropdownMenuItem onSelect={handleSignOut}>
                            <LogOut className="mr-2 h-4 w-4" />
                            <span>Sign Out</span>
                        </DropdownMenuItem>
                        ) : (
                        <Link href="/login">
                            <DropdownMenuItem>
                                <LogIn className="mr-2 h-4 w-4" />
                                <span>Sign In / Sign Up</span>
                            </DropdownMenuItem>
                        </Link>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
             <DialogContent>
                {openDialog === 'profile' && renderProfileContent()}
                {openDialog === 'highscores' && renderHighScoresContent()}
                {openDialog === 'competitions' && renderCompetitionsContent()}
                {openDialog === 'how-to-play' && renderHowToPlayContent()}
                {openDialog === 'about' && (
                    <>
                        <DialogHeader>
                            <DialogTitle>About PokéGuess</DialogTitle>
                        </DialogHeader>
                        <div className="py-4 text-sm space-y-4 text-left">
                           <p>
                                PokéGuess is a fan-made trivia game designed for Pokémon enthusiasts who love testing their knowledge of Pokémon cards in a fun, interactive way. Guess the Pokémon from a blurred card image, challenge yourself with limited lives, and climb the leaderboard!
                           </p>
                           <div className="space-y-1">
                                <p>Created by: <strong>Brandon Sassin</strong></p>
                                <p>With support from: <strong>John Pribesh</strong></p>
                           </div>
                           <p>
                                PokéGuess is powered by the <a href="https://pokemontcg.io/" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">Pokémon TCG API</a>, which provides the official card data and images used in the game.
                           </p>
                            <p className="pt-2 text-muted-foreground">
                                This is a work in progress — new features, cards, and game modes are on the way. Thank you for playing and supporting the project!
                            </p>
                        </div>
                        <DialogFooter>
                            <DialogClose asChild>
                                <Button>Close</Button>
                            </DialogClose>
                        </DialogFooter>
                    </>
                )}
            </DialogContent>
        </Dialog>
      </header>
  );
}

export default function PlayPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [showHowToPlay, setShowHowToPlay] = useState(false);
  const { user, loading: authLoading } = useAuth();
  const isMobile = useIsMobile();
  const { toast } = useToast();

  const checkDb = async () => {
    setLoading(true);
    setError(null);
    try {
      // Check if there are any cards in the database. We only need 1 to confirm.
      const pokemon = await getRandomCardsFromFirestore(1);
      if (pokemon.length === 0) {
          throw new Error('No cards found in the database.');
      }
    } catch (e: any) {
      console.error("Failed to fetch initial Pokémon list:", e);
      setError(e.message || "Could not load game data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    checkDb();
    // Show the "How to Play" modal only on the first visit.
    const hasSeenIntro = sessionStorage.getItem('hasSeenIntro');
    if (!hasSeenIntro) {
      setShowHowToPlay(true);
      sessionStorage.setItem('hasSeenIntro', 'true');
    }
  }, []);

  const renderContent = () => {
    if (loading || authLoading) {
      return (
        <div className="flex h-full items-center justify-center">
          <Loader2 className="h-16 w-16 animate-spin text-white" />
        </div>
      );
    }

    if (error) {
      return (
        <div className="flex h-full flex-col items-center justify-center text-center text-white">
          <p className="mb-4">{error}</p>
          <p className="mb-4 text-sm text-gray-400">Your card database seems to be empty. Please sync the cards to begin.</p>
        </div>
      );
    }
    
    return isMobile ? (
        <PokemonGameMobile user={user} />
    ) : (
        <PokemonGame user={user} />
    );
  };

  return (
    <div className="relative h-screen overflow-auto bg-gray-900">
      <PlayPageHeader />
      <Dialog open={showHowToPlay} onOpenChange={setShowHowToPlay}>
        <DialogContent>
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
                    <Button onClick={() => setShowHowToPlay(false)}>Got it!</Button>
                </DialogClose>
            </DialogFooter>
        </DialogContent>
      </Dialog>
      <main className="h-[calc(100vh-3rem)]">
        {renderContent()}
      </main>
    </div>
  );
}

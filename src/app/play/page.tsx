

'use client';

import PokemonGame from './game';
import PokemonGameMobile from './game-mobile'; // Import the new mobile component
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogFooter,
  DialogClose,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Menu, Trophy, Info, LogIn, LogOut, User, Loader2, Award, Star, CalendarDays, BarChart, Edit, Check, XIcon, PlusSquare, Home, ChevronLeft } from 'lucide-react';
import { useAuth } from '@/hooks/use-auth';
import { useIsMobile } from '@/hooks/use-mobile'; // Import the new hook
import { useState, useEffect, useCallback, useMemo } from 'react';
import { getUserProfile, getHighScores, type UserProfileWithBadges, BADGE_TIERS, updateUserProfile } from '@/services/user';
import { getActiveEventDetails, getEventScoreForUser, type EventScore, type Event } from '@/services/events';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { cn } from '@/lib/utils';
import { useToast } from '@/hooks/use-toast';
import { getRandomCardsFromFirestore } from "@/services/pokemon";
import Image from 'next/image';
import { Card, CardContent, CardHeader, CardFooter } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';

const AVATAR_OPTIONS = [
    'https://images.pokemontcg.io/base1/58.png',
    'https://images.pokemontcg.io/base1/4.png',
    'https://images.pokemontcg.io/base1/2.png',
    'https://images.pokemontcg.io/base1/15.png',
    'https://images.pokemontcg.io/base1/1.png',
    'https://images.pokemontcg.io/base1/10.png',
    'https://images.pokemontcg.io/base1/21.png',
    'https://images.pokemontcg.io/base1/91.png'
];


const calculateTimeLeft = (endDate: string | null) => {
    if (!endDate) return { days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 };
  
    const difference = new Date(endDate).getTime() - new Date().getTime();
  
    if (difference > 0) {
      return {
        days: Math.floor(difference / (1000 * 60 * 60 * 24)),
        hours: Math.floor((difference / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((difference / 1000 / 60) % 60),
        seconds: Math.floor((difference / 1000) % 60),
        total: difference,
      };
    }
  
    return { days: 0, hours: 0, minutes: 0, seconds: 0, total: 0 };
};

const EventCountdown = ({ endDate }: { endDate: string | null }) => {
    const [timeLeft, setTimeLeft] = useState(() => calculateTimeLeft(endDate));
    const [formattedEndDate, setFormattedEndDate] = useState('');
  
    useEffect(() => {
        if (!endDate) return;

        // Format the end date for display
        const date = new Date(endDate);
         setFormattedEndDate(date.toLocaleString(undefined, { 
            month: 'short', 
            day: 'numeric', 
            year: 'numeric', 
            hour: 'numeric', 
            minute: '2-digit' 
        }));

        // Set initial time immediately for countdown
        setTimeLeft(calculateTimeLeft(endDate));
    
        const timer = setInterval(() => {
          setTimeLeft(calculateTimeLeft(endDate));
        }, 1000);
    
        return () => clearInterval(timer);
    }, [endDate]);

    if (timeLeft.total <= 0) {
        return <p className="text-sm text-center text-red-500 font-bold my-2">Event has ended!</p>;
    }
  
    const formatTime = (time: number) => time.toString().padStart(2, '0');
  
    return (
      <div className="text-center my-2 space-y-2">
        <p className="text-sm"><span className="text-muted-foreground">Event ends:</span> <span className="font-bold">{formattedEndDate}</span></p>
        <div className="flex justify-center items-baseline gap-2 text-lg font-bold text-primary">
            <div>{timeLeft.days}<span className="text-xs font-normal">D</span></div>
            <div>:</div>
            <div>{formatTime(timeLeft.hours)}<span className="text-xs font-normal">H</span></div>
            <div>:</div>
            <div>{formatTime(timeLeft.minutes)}<span className="text-xs font-normal">M</span></div>
            <div>:</div>
            <div>{formatTime(timeLeft.seconds)}<span className="text-xs font-normal">S</span></div>
        </div>
      </div>
    );
};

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


function PlayPageHeader({
    userProfile,
    onSignOut,
    onProfileUpdate,
    activeEvent,
}: {
    userProfile: UserProfileWithBadges | null;
    onSignOut: () => void;
    onProfileUpdate: () => void;
    activeEvent: Event | null;
}) {
    const { user, loading } = useAuth();
    const [isMenuOpen, setIsMenuOpen] = useState(false);
    const [activeView, setActiveView] = useState('main');

    const [highScores, setHighScores] = useState<UserProfileWithBadges[]>([]);
    const [highScoresLoading, setHighScoresLoading] = useState(false);
    
    const [competitionScores, setCompetitionScores] = useState<EventScore[]>([]);
    const [competitionLoading, setCompetitionLoading] = useState(false);
    const [userEventScore, setUserEventScore] = useState<EventScore | null>(null);
    const { toast } = useToast();
    
    const [isEditingName, setIsEditingName] = useState(false);
    const [newDisplayName, setNewDisplayName] = useState('');
    const [isUpdatingName, setIsUpdatingName] = useState(false);
    const [isEditingAvatar, setIsEditingAvatar] = useState(false);
    const [newAvatar, setNewAvatar] = useState('');
    const [isUpdatingAvatar, setIsUpdatingAvatar] = useState(false);
    const [selectedCaughtPokemon, setSelectedCaughtPokemon] = useState<string | null>(null);
    const [selectedProfile, setSelectedProfile] = useState<UserProfileWithBadges | null>(null);

    const viewTitles: { [key: string]: string } = {
        main: 'Menu',
        profile: 'Profile',
        highscores: 'High Scores',
        competitions: activeEvent?.name || 'Event',
        'how-to-play': 'How to Play',
        about: 'About',
    };

    useEffect(() => {
        if (!isMenuOpen) {
           // Reset to main view after a delay to allow the closing animation to finish
           setTimeout(() => {
                setActiveView('main');
           }, 200);
        }
    }, [isMenuOpen]);

    useEffect(() => {
        if (userProfile?.displayName) {
            setNewDisplayName(userProfile.displayName);
        }
         if (userProfile?.photoURL) {
            setNewAvatar(userProfile.photoURL);
        }
    }, [userProfile]);

    const handleViewChange = async (view: string) => {
        if (view === 'profile' && user) {
            setIsEditingName(false);
            setIsEditingAvatar(false);
            onProfileUpdate(); 
            if (activeEvent) {
                const score = await getEventScoreForUser(activeEvent.id, user.uid);
                setUserEventScore(score);
            }
        }
        if (view === 'highscores') {
            setHighScoresLoading(true);
            const scores = await getHighScores();
            setHighScores(scores);
            setHighScoresLoading(false);
        }
        if (view === 'competitions' && activeEvent) {
            setCompetitionLoading(true);
            const { scores } = await getActiveEventDetails();
            setCompetitionScores(scores);
            if (user) {
                const score = await getEventScoreForUser(activeEvent.id, user.uid);
                setUserEventScore(score);
            }
            setCompetitionLoading(false);
        }
        setActiveView(view);
    }
  
  const handleDisplayNameSave = async () => {
    if (!user || !newDisplayName.trim()) {
        toast({ title: "Error", description: "Trainer Name cannot be empty.", variant: "destructive" });
        return;
    }
    if (newDisplayName.trim() === userProfile?.displayName) {
        setIsEditingName(false);
        return;
    }
    setIsUpdatingName(true);
    const { success, message } = await updateUserProfile(user, { displayName: newDisplayName.trim() });
    if (success) {
        toast({ title: "Success", description: "Your Trainer Name has been updated." });
        onProfileUpdate();
        setIsEditingName(false);
    } else {
        toast({ title: "Error", description: message, variant: "destructive" });
    }
    setIsUpdatingName(false);
  };
  
  const handleAvatarSave = async (avatarUrl?: string) => {
    const urlToSave = avatarUrl || newAvatar;
    if (!user || !urlToSave) {
        return;
    }
    if (urlToSave === userProfile?.photoURL) {
        setIsEditingAvatar(false);
        setSelectedCaughtPokemon(null);
        return;
    }
    setIsUpdatingAvatar(true);
    const { success, message } = await updateUserProfile(user, { photoURL: urlToSave });
    if (success) {
        toast({ title: "Success", description: "Your avatar has been updated." });
        onProfileUpdate();
        setIsEditingAvatar(false);
        setSelectedCaughtPokemon(null);
    } else {
        toast({ title: "Error", description: message, variant: "destructive" });
    }
    setIsUpdatingAvatar(false);
  };

  const renderProfileContent = () => {
    if (loading || (user && !userProfile)) {
      return (
          <div className="p-4 space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
              <Skeleton className="h-24 w-24 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-4 w-48" />
              </div>
            </div>
          </div>
      );
    }

    if (!user || !userProfile) {
      return (
        <div className="p-4 text-center">
          <p className="mb-4">Sign in to view your profile and save your progress.</p>
          <Link href="/login">
            <Button onClick={() => setIsMenuOpen(false)}>Sign In / Sign Up</Button>
          </Link>
        </div>
      );
    }
    
    return (
      <>
        <div className="p-4 space-y-6">
            {isEditingAvatar ? (
                <div>
                    <Label>Choose new Avatar</Label>
                    <div className="grid grid-cols-4 gap-2 mt-2">
                        {AVATAR_OPTIONS.map((url) => (
                            <button
                                key={url}
                                type="button"
                                onClick={() => setNewAvatar(url)}
                                className={cn(
                                    'relative aspect-[63/88] w-full h-auto rounded-md overflow-hidden transition-all duration-200',
                                    'ring-2 ring-transparent hover:ring-primary',
                                    newAvatar === url && 'ring-primary ring-offset-2 ring-offset-background'
                                )}
                                disabled={isUpdatingAvatar}
                            >
                            <Image src={url} alt="Avatar" layout="fill" objectFit="cover" />
                            </button>
                        ))}
                    </div>
                     <div className="flex items-center gap-2 mt-4">
                        <Button onClick={() => handleAvatarSave()} disabled={isUpdatingAvatar}>
                             {isUpdatingAvatar ? <Loader2 className="animate-spin" /> : <Check />}
                             Save Avatar
                        </Button>
                        <Button variant="ghost" onClick={() => setIsEditingAvatar(false)} disabled={isUpdatingAvatar}>
                            Cancel
                        </Button>
                    </div>
                </div>
            ) : (
                 <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                     <div className="flex items-center gap-2">
                        <Avatar className="h-32 w-auto aspect-[63/88]">
                            <AvatarImage src={userProfile.photoURL || undefined} alt={userProfile.displayName || 'User'} className="object-cover" />
                            <AvatarFallback>{userProfile.displayName?.[0] || userProfile.email?.[0] || 'U'}</AvatarFallback>
                        </Avatar>
                         <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setIsEditingAvatar(true)}>
                            <Edit className="h-4 w-4" />
                        </Button>
                    </div>
                    <div className="space-y-1 w-full">
                    <Label htmlFor="trainerName" className="text-sm text-muted-foreground">Trainer Name</Label>
                    {isEditingName ? (
                        <div className="flex items-center gap-2">
                        <Input 
                            id="trainerName"
                            value={newDisplayName || ''}
                            onChange={(e) => setNewDisplayName(e.target.value)}
                            className="h-8"
                            disabled={isUpdatingName}
                        />
                        <Button size="icon" className="h-8 w-8" onClick={handleDisplayNameSave} disabled={isUpdatingName}>
                            {isUpdatingName ? <Loader2 className="animate-spin h-4 w-4" /> : <Check className="h-4 w-4" />}
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setIsEditingName(false)} disabled={isUpdatingName}>
                            <XIcon className="h-4 w-4" />
                        </Button>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2">
                        <h3 className="text-xl font-semibold">{userProfile.displayName || 'User'}</h3>
                        <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => setIsEditingName(true)}>
                            <Edit className="h-4 w-4" />
                        </Button>
                        </div>
                    )}
                     <p className="text-sm text-muted-foreground break-all">
                        {userProfile.email}
                    </p>
                    </div>
                </div>
            )}
         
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
          {activeEvent && userEventScore && (
            <div className="rounded-lg border p-4 bg-primary/10">
              <p className="text-sm text-muted-foreground">{activeEvent.name} Score</p>
              <p className="text-2xl font-bold">{userEventScore.score}</p>
            </div>
          )}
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
            <div>
                <h4 className="text-md font-semibold mb-2">Caught Pokémon ({userProfile.caughtPokemon?.length || 0} / {userProfile.badges[0]?.catchLimit || 0})</h4>
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                    {userProfile.caughtPokemon?.length > 0 ? (
                        userProfile.caughtPokemon.map(url => (
                            <button
                                key={url}
                                className="relative aspect-[63/88] w-full h-auto rounded-md overflow-hidden ring-2 ring-transparent hover:ring-primary focus:ring-primary"
                                onClick={() => setSelectedCaughtPokemon(url)}
                            >
                                <Image src={url} alt="Caught Pokémon" layout="fill" objectFit="cover" />
                            </button>
                        ))
                    ) : (
                        <p className="text-sm text-muted-foreground col-span-full">No Pokémon caught yet.</p>
                    )}
                </div>
            </div>
        </div>
         <Dialog open={!!selectedCaughtPokemon} onOpenChange={(isOpen) => !isOpen && setSelectedCaughtPokemon(null)}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle></DialogTitle>
                </DialogHeader>
                <div className="py-4 flex flex-col items-center gap-4">
                    <Image src={selectedCaughtPokemon || ''} alt="Selected Pokémon" width={240} height={330} className="rounded-lg" />
                    <Button onClick={() => handleAvatarSave(selectedCaughtPokemon || undefined)} disabled={isUpdatingAvatar}>
                        {isUpdatingAvatar ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <User className="mr-2 h-4 w-4" />}
                        Set as Avatar
                    </Button>
                </div>
            </DialogContent>
        </Dialog>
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
        <div className="p-4">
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

            {activeEvent?.endDate && <EventCountdown endDate={activeEvent.endDate} />}
            
            <div className="mt-4">
                <h3 className="font-bold text-lg mb-2 text-center">Leaderboard</h3>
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
                    <div className="w-full">
                        <div className="grid grid-cols-[auto_1fr_auto] gap-x-3 px-2 pb-2 text-xs font-semibold text-muted-foreground">
                            <div className="text-center">#</div>
                            <div className="">Trainer</div>
                            <div className="text-right">Score</div>
                        </div>
                        <ul className="space-y-2">
                        {competitionScores.map((scoreUser, index) => {
                            const rank = index + 1;
                            return (
                            <li key={scoreUser.uid} 
                                className={cn(
                                    "grid grid-cols-[auto_1fr_auto] items-center gap-x-3 p-2 rounded-lg",
                                    rank === 1 && "bg-yellow-400/10 border border-yellow-400/20",
                                    rank === 2 && "bg-slate-400/10 border border-slate-400/20",
                                    rank === 3 && "bg-orange-500/10 border border-orange-500/20"
                                )}
                            >
                                <div className="text-center font-bold">{getRankIcon(rank)}</div>
                                <div className="flex items-center gap-2 min-w-0">
                                    <Avatar className="h-10 w-auto aspect-[63/88]">
                                    <AvatarImage src={scoreUser.photoURL || ''} alt={scoreUser.displayName || 'User'} className="object-cover"/>
                                        <AvatarFallback>{scoreUser.displayName?.[0] || 'U'}</AvatarFallback>
                                    </Avatar>
                                    <div className="flex-1 min-w-0">
                                        <p className="font-semibold text-base break-words">{scoreUser.displayName}</p>
                                    </div>
                                </div>
                                <p className="font-bold text-right text-lg">
                                    {scoreUser.score}
                                </p>
                            </li>
                            )
                        })}
                        </ul>
                    </div>
                ) : (
                    <p className="text-center text-muted-foreground">No scores yet for this event. Be the first to post!</p>
                )}
            </div>
            
            <Separator className="my-4" />

            <div className="space-y-2 text-sm text-left p-4">
                <h3 className="font-bold text-lg text-center">Claiming Your Prize</h3>
                <p>Winners can claim prizes in person at the conclusion of the event at the 757 Card Show.</p>
                <p>If you are unable to attend, we will contact you via your registered email address to arrange for your prizes to be mailed.</p>
            </div>
         </div>
    );
  };

  const renderHighScoresContent = () => {
    const getRankIcon = (rank: number) => {
        if (rank === 1) return <Star className="h-5 w-5 text-yellow-400 fill-yellow-400" />;
        if (rank === 2) return <Star className="h-5 w-5 text-slate-400 fill-slate-400" />;
        if (rank === 3) return <Star className="h-5 w-5 text-orange-500 fill-orange-500" />;
        return <span className="text-sm font-bold w-5 text-center">{rank}</span>;
      };

    return (
        <div className="flex-grow p-4">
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
                <div className="w-full">
                <div className="grid grid-cols-[auto_1fr_auto_auto] gap-x-3 px-2 pb-2 text-xs font-semibold text-muted-foreground">
                    <div className="text-center">#</div>
                    <div className="">Trainer</div>
                    <div className="text-center">Cards</div>
                    <div className="text-right">Score</div>
                </div>
                <ul className="space-y-2">
                    {highScores.map((scoreUser, index) => (
                    <li 
                        key={scoreUser.uid} 
                        className={cn(
                        "grid grid-cols-[auto_1fr_auto_auto] items-center gap-x-3 p-2 rounded-lg",
                        index === 0 && "bg-yellow-400/10 border border-yellow-400/20",
                        index === 1 && "bg-slate-400/10 border border-slate-400/20",
                        index === 2 && "bg-orange-500/10 border border-orange-500/20"
                        )}
                    >
                        <div className="text-center font-bold">{getRankIcon(index + 1)}</div>
                        <div className="flex items-center gap-2 min-w-0">
                         <button type="button" onClick={() => setSelectedProfile(scoreUser)} className="group relative">
                           <Avatar className="h-10 w-auto aspect-[63/88] rounded-md transition-transform group-hover:scale-105">
                                <AvatarImage src={scoreUser.photoURL || ''} alt={scoreUser.displayName || 'User'} className="object-cover" />
                                <AvatarFallback>{scoreUser.displayName?.[0] || 'U'}</AvatarFallback>
                            </Avatar>
                         </button>
                        <div className="flex-1 min-w-0">
                            <p className="font-semibold text-base break-words">{scoreUser.displayName}</p>
                            <div className="flex flex-wrap gap-1">
                            {scoreUser.badges?.map(badge => (
                                <div key={badge.name} className="relative overflow-hidden rounded-full">
                                <Badge variant="outline" className={cn(badge.color, "text-xs px-1.5 py-0.5")}>{badge.name}</Badge>
                                <div className="pointer-events-none absolute inset-0 animate-background-shimmer bg-[linear-gradient(110deg,transparent,45%,rgba(255,255,255,0.5),55%,transparent)] bg-[length:250%_100%]" />
                                </div>
                            ))}
                            </div>
                        </div>
                        </div>
                        <div className="text-center text-sm text-muted-foreground">{scoreUser.roundsPlayed}</div>
                        <div className="text-right">
                        <p className="font-bold text-lg">{scoreUser.highScore}</p>
                        </div>
                    </li>
                    ))}
                </ul>
                </div>
            ) : (
                <p className="text-center text-muted-foreground">No high scores yet. Be the first!</p>
            )}
        </div>
    );
  };

   const HowToPlayContent = () => (
    <div className="p-4 text-left text-sm space-y-4">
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
                <p className="mb-2">Sign in with Email to:</p>
                <ul className="list-inside list-disc space-y-1">
                <li>Earn badges & Catch Pokémon</li>
                <li>Track your stats</li>
                <li>Compete on the high score list and events!</li>
                </ul>
        </div>
    </div>
    );

    const AboutContent = () => (
        <div className="p-4 text-sm space-y-4 text-left">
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
    );
    
  const ViewProfileDialog = () => {
    if (!selectedProfile) return null;
    return (
      <Dialog open={!!selectedProfile} onOpenChange={(isOpen) => !isOpen && setSelectedProfile(null)}>
        <DialogContent>
            <DialogHeader>
                 <DialogTitle>View Profile</DialogTitle>
            </DialogHeader>
          <div className="py-4 flex flex-col items-center gap-4">
             <div className="w-full space-y-4 text-left">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">Trainer Name:</span> 
                  <span className="truncate">{selectedProfile.displayName}</span>
                   {selectedProfile.badges.length > 0 && (
                        <div className="relative overflow-hidden rounded-full ml-auto">
                            <Badge variant="outline" className={cn("w-24 justify-center", selectedProfile.badges[0].color)}>
                                {selectedProfile.badges[0].name}
                            </Badge>
                            <div className="pointer-events-none absolute inset-0 animate-background-shimmer bg-[linear-gradient(110deg,transparent,45%,rgba(255,255,255,0.5),55%,transparent)] bg-[length:250%_100%]" />
                        </div>
                    )}
                </div>
                <div className="flex items-center gap-2">
                    <span className="font-semibold">High Score:</span>
                    <span>{selectedProfile.highScore}</span>
                </div>
            </div>
             <Image src={selectedProfile.photoURL || ''} alt="Selected Pokémon" width={240} height={330} className="rounded-lg" />
          </div>
        </DialogContent>
      </Dialog>
    );
  };

  return (
     <header className="top-0 left-0 right-0 z-50 flex items-center justify-between px-2 bg-gray-900/50 backdrop-blur-sm h-12">
        <Link href="/" className="flex items-center gap-2">
            <Image src="/images/main-logo.png" alt="PokéGuess Logo" width={140} height={40} className="object-contain" />
        </Link>
        <Dialog open={isMenuOpen} onOpenChange={setIsMenuOpen}>
            <DialogTrigger asChild>
                 <Button variant="ghost" size="icon">
                    {loading ? <Loader2 className="h-6 w-6 animate-spin text-white" /> : <Menu className="h-6 w-6 text-white" />}
                    <span className="sr-only">Open game menu</span>
                </Button>
            </DialogTrigger>
            <DialogContent className="max-w-xs p-0 gap-0 sm:rounded-2xl" data-view={activeView}>
                <div className="relative overflow-x-hidden">
                    <DialogHeader className="relative flex shrink-0 items-center justify-center border-b bg-background/80 p-4 backdrop-blur-sm z-10">
                        <Button 
                            variant="ghost" 
                            size="icon" 
                            className={cn(
                                "absolute left-2 top-1/2 -translate-y-1/2 h-11 w-11 rounded-full border-2 border-primary/50 bg-background/50 text-primary transition-all hover:scale-110 hover:border-primary hover:shadow-[0_0_15px_theme(colors.primary)] active:scale-100 flex items-center justify-center",
                                activeView === 'main' && 'invisible'
                            )}
                            style={{ animation: 'pop-in 0.3s ease-out, neon-glow 2s infinite' }}
                            onClick={() => setActiveView('main')}>
                            <ChevronLeft className="h-6 w-6"/>
                        </Button>
                        <DialogTitle className="text-lg font-semibold">{viewTitles[activeView]}</DialogTitle>
                    </DialogHeader>

                    <div className="flex transition-transform duration-300 ease-in-out" style={{ transform: activeView !== 'main' ? 'translateX(-100%)' : 'translateX(0%)' }}>
                        
                        {/* Main Menu View */}
                         <div className="w-full shrink-0">
                            <div className="p-4 flex flex-col gap-2">
                                <Button variant="secondary" onClick={() => handleViewChange('profile')} disabled={!user}>
                                    <User className="mr-2 h-4 w-4" />
                                    <span>Profile</span>
                                </Button>
                                <Button variant="secondary" onClick={() => handleViewChange('highscores')}>
                                    <Trophy className="mr-2 h-4 w-4" />
                                    <span>Highscores</span>
                                </Button>
                                 {activeEvent && (
                                    <Button variant="secondary" onClick={() => handleViewChange('competitions')}>
                                        <Award className="mr-2 h-4 w-4" />
                                        <span>{activeEvent.name}</span>
                                    </Button>
                                 )}
                                <Button variant="secondary" onClick={() => handleViewChange('how-to-play')}>
                                    <Info className="mr-2 h-4 w-4" />
                                    <span>How to Play</span>
                                </Button>
                                <Button variant="secondary" onClick={() => handleViewChange('about')}>
                                    <Info className="mr-2 h-4 w-4" />
                                    <span>About</span>
                                </Button>
                                 <Separator className="my-2"/>
                                  {user ? (
                                    <Button variant="destructive" onClick={() => { setIsMenuOpen(false); onSignOut(); }}>
                                        <LogOut className="mr-2 h-4 w-4" />
                                        <span>Sign Out</span>
                                    </Button>
                                    ) : (
                                    <Button asChild onClick={() => setIsMenuOpen(false)}>
                                        <Link href="/login">
                                            <LogIn className="mr-2 h-4 w-4" />
                                            <span>Sign In / Sign Up</span>
                                        </Link>
                                    </Button>
                                    )}
                            </div>
                        </div>

                         {/* Sub-views container */}
                        <div className="absolute top-0 left-full w-full h-full bg-background flex flex-col transition-transform duration-300 ease-in-out">
                            <ScrollArea className="flex-grow">
                                {activeView === 'profile' && renderProfileContent()}
                                {activeView === 'highscores' && renderHighScoresContent()}
                                {activeView === 'competitions' && renderCompetitionsContent()}
                                {activeView === 'how-to-play' && <HowToPlayContent/>}
                                {activeView === 'about' && <AboutContent/>}
                            </ScrollArea>
                        </div>
                    </div>
                </div>
            </DialogContent>
        </Dialog>
        <ViewProfileDialog />
      </header>
  );
}

const BadgeEarnedDialog = ({ badge, isOpen, onOpenChange, onAcknowledged }: { badge: any; isOpen: boolean; onOpenChange: (open: boolean) => void, onAcknowledged: () => void; }) => {
    if (!badge) return null;

    const handleOpenChange = (open: boolean) => {
        if (!open) {
            onAcknowledged();
        }
        onOpenChange(open);
    }

    let message = `You can now catch and store up to ${badge.catchLimit} Pokémon in your profile!`;
    if (badge.catchLimit === 0) {
        message = "Keep playing to unlock the ability to catch Pokémon!";
    } else if (badge.catchLimit === 1) {
        message = `You can now catch 1 Pokémon! Check your profile to see your collection.`;
    }

    return (
        <Dialog open={isOpen} onOpenChange={handleOpenChange}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle className="flex items-center justify-center flex-col gap-2 text-center">
                        <Award className="w-12 h-12 text-primary" />
                        Badge Earned!
                    </DialogTitle>
                    <DialogDescription className="text-center pt-2">
                        Congratulations! You've earned the
                    </DialogDescription>
                </DialogHeader>
                <div className="flex justify-center items-center flex-col gap-4 py-4">
                     <div className="relative overflow-hidden rounded-full">
                        <Badge variant="outline" className={cn("w-32 py-2 text-lg justify-center", badge.color)}>
                            {badge.name}
                        </Badge>
                        <div className="pointer-events-none absolute inset-0 animate-background-shimmer bg-[linear-gradient(110deg,transparent,45%,rgba(255,255,255,0.5),55%,transparent)] bg-[length:250%_100%]" />
                    </div>
                    <p className="text-sm text-center text-muted-foreground">{message}</p>
                </div>
                <DialogFooter>
                    <DialogClose asChild>
                        <Button>Awesome!</Button>
                    </DialogClose>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
};


export default function PlayPage() {
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const { user, loading: authLoading, signOut } = useAuth();
    const [userProfile, setUserProfile] = useState<UserProfileWithBadges | null>(null);
    const [earnedBadge, setEarnedBadge] = useState<any>(null);
    const [isBadgeDialogOpen, setIsBadgeDialogOpen] = useState(false);
    const [seenBadgeName, setSeenBadgeName] = useState<string | null>(null);
    const isMobile = useIsMobile();
    const gameKey = useMemo(() => user?.uid || 'guest', [user]);
    const [activeEvent, setActiveEvent] = useState<Event | null>(null);
    const [showEventNotification, setShowEventNotification] = useState(false);
  
    const fetchUserProfile = useCallback(async () => {
      if (user) {
          const profile = await getUserProfile(user.uid);
          setUserProfile(profile);
      } else {
          setUserProfile(null);
      }
    }, [user]);
  
    useEffect(() => {
      async function checkDbAndEvents() {
          setLoading(true);
          setError(null);
          try {
              const pokemon = await getRandomCardsFromFirestore(1);
              if (pokemon.length === 0) {
                  throw new Error('No cards found in the database.');
              }
              const { event } = await getActiveEventDetails();
              setActiveEvent(event);
  
              if (event) {
                const hasSeenEvent = sessionStorage.getItem(`seenEvent_${event.id}`);
                if (!hasSeenEvent) {
                  setShowEventNotification(true);
                }
              }
  
          } catch (e: any) {
              console.error("Failed to load game data:", e);
              setError(e.message || "Could not load game data.");
          } finally {
              setLoading(false);
          }
      }
      
      checkDbAndEvents();
      
      if (!authLoading) {
          fetchUserProfile();
      }
    }, [authLoading, fetchUserProfile]);
    
    const handleProfileUpdate = useCallback(() => {
        fetchUserProfile();
    }, [fetchUserProfile]);
  
    const handleSignOut = () => {
        signOut();
        setUserProfile(null);
    }
  
    const handleBadgeEarned = useCallback((badge: any) => {
        if (badge && badge.name !== seenBadgeName) {
            setEarnedBadge(badge);
            setIsBadgeDialogOpen(true);
        }
    }, [seenBadgeName]);

    const handleBadgeAcknowledged = () => {
        if (earnedBadge) {
            setSeenBadgeName(earnedBadge.name);
        }
    };

    const handleEventNotificationClose = () => {
        setShowEventNotification(false);
        if (activeEvent) {
            sessionStorage.setItem(`seenEvent_${activeEvent.id}`, 'true');
        }
    };
  
    const handleGameEnd = (finalScore: number, finalRounds: number) => {
      if(user) {
          handleProfileUpdate();
      }
    };
  
    const gameComponent = useMemo(() => {
      if (loading || authLoading) {
        return null;
      }
  
      if (error) {
        return (
          <div className="flex h-full flex-col items-center justify-center text-center text-white">
            <p className="mb-4">{error}</p>
            <p className="mb-4 text-sm text-gray-400">Your card database seems to be empty. Please sync the cards to begin.</p>
          </div>
        );
      }
      
      const GameComponent = isMobile ? PokemonGameMobile : PokemonGame;
      return <GameComponent 
          key={gameKey} 
          user={user} 
          userProfile={userProfile} 
          onGameEnd={handleGameEnd} 
          onProfileUpdate={handleProfileUpdate}
          onBadgeEarned={handleBadgeEarned}
      />;
    }, [loading, authLoading, error, isMobile, user, userProfile, handleGameEnd, handleProfileUpdate, handleBadgeEarned, gameKey]);
  
  
    return (
      <div className="relative h-screen overflow-hidden bg-gray-900">
        <PlayPageHeader 
          userProfile={userProfile} 
          onSignOut={handleSignOut}
          onProfileUpdate={handleProfileUpdate}
          activeEvent={activeEvent}
        />
        <BadgeEarnedDialog 
            badge={earnedBadge} 
            isOpen={isBadgeDialogOpen} 
            onOpenChange={setIsBadgeDialogOpen} 
            onAcknowledged={handleBadgeAcknowledged}
        />
        <Dialog open={showEventNotification} onOpenChange={handleEventNotificationClose}>
            <DialogContent>
                <DialogHeader>
                    <div className="flex justify-center pb-4">
                        <Award className="w-12 h-12 text-primary" />
                    </div>
                    <DialogTitle className="text-center">
                       Event is Live!
                    </DialogTitle>
                </DialogHeader>
                <div className="py-4 text-center">
                    <p className="text-muted-foreground">
                         {user 
                            ? <>The <strong className="text-primary">{activeEvent?.name}</strong> event is currently active. Any new high score you set will be submitted to the event leaderboard. Good luck!</>
                            : <>The <strong className="text-primary">{activeEvent?.name}</strong> event is currently active. Sign in to record your score on the leaderboard and compete for prizes!</>
                        }
                    </p>
                </div>
                <DialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0">
                    {user ? (
                        <Button onClick={handleEventNotificationClose} className="w-full">Let's Go!</Button>
                    ) : (
                        <>
                            <Button onClick={handleEventNotificationClose} variant="outline" className="w-full">Play as Guest</Button>
                            <Button asChild className="w-full">
                                <Link href="/login">
                                 Sign In & Compete
                                </Link>
                            </Button>
                        </>
                    )}
                </DialogFooter>
            </DialogContent>
        </Dialog>
        <main className="h-[calc(100vh-3rem)]">
           {loading || authLoading ? (
             <div className="flex h-full items-center justify-center">
               <Loader2 className="h-16 w-16 animate-spin text-white" />
             </div>
           ) : (
             gameComponent
           )}
        </main>
      </div>
    );
  }

    



    



    


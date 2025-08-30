import { getFourPokemon } from '../actions';
import PokemonGame from './game';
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
  DialogTrigger,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Menu, Trophy, Info, LogIn, LogOut, User } from 'lucide-react';

const PokeballIcon = (props: React.SVGProps<SVGSVGElement>) => (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <line x1="2" y1="12" x2="22" y2="12"></line>
      <path d="M12 2a10 10 0 0 0-10 10h20a10 10 0 0 0-10-10z"></path>
      <path d="M12 22a10 10 0 0 1-10-10h20a10 10 0 0 1-10 10z"></path>
      <circle cx="12" cy="12" r="3" fill="white"></circle>
    </svg>
  );

export default async function PlayPage() {
  // Fetch the initial, un-shuffled list of Pokémon on the server.
  const initialPokemonList = await getFourPokemon();

  // Pass this server-fetched data to the client component.
  return (
    <div className="relative min-h-screen bg-gray-900">
      <header className="fixed top-0 left-0 right-0 z-50 flex items-center justify-between p-4 bg-gray-900/50 backdrop-blur-sm">
        <Link href="/" className="flex items-center gap-2">
            <PokeballIcon className="h-6 w-6 text-white"/>
            <h1 className="text-xl font-bold text-white">PokéGuess</h1>
        </Link>
        <Dialog>
            <DropdownMenu>
                <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="icon">
                        <Menu className="h-6 w-6 text-white" />
                        <span className="sr-only">Open user menu</span>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DialogTrigger asChild>
                         <DropdownMenuItem>
                            <User className="mr-2 h-4 w-4" />
                            <span>Profile</span>
                        </DropdownMenuItem>
                    </DialogTrigger>
                    <Dialog name="highscores">
                      <DialogTrigger asChild>
                           <DropdownMenuItem>
                              <Trophy className="mr-2 h-4 w-4" />
                              <span>Highscores</span>
                          </DropdownMenuItem>
                      </DialogTrigger>
                      <DialogContent>
                          <DialogHeader>
                              <DialogTitle>Coming Soon!</DialogTitle>
                              <DialogDescription>
                                  This feature is not yet implemented. Check back later!
                              </DialogDescription>
                          </DialogHeader>
                          <DialogFooter>
                              <DialogClose asChild>
                                  <Button>Close</Button>
                              </DialogClose>
                          </DialogFooter>
                      </DialogContent>
                    </Dialog>
                     <Dialog name="about">
                      <DialogTrigger asChild>
                           <DropdownMenuItem>
                              <Info className="mr-2 h-4 w-4" />
                              <span>About</span>
                          </DropdownMenuItem>
                      </DialogTrigger>
                       <DialogContent>
                          <DialogHeader>
                              <DialogTitle>Coming Soon!</DialogTitle>
                              <DialogDescription>
                                  This feature is not yet implemented. Check back later!
                              </DialogDescription>
                          </DialogHeader>
                          <DialogFooter>
                              <DialogClose asChild>
                                  <Button>Close</Button>
                              </DialogClose>
                          </DialogFooter>
                      </DialogContent>
                    </Dialog>
                    <DropdownMenuSeparator />
                     <DropdownMenuItem disabled>
                        <LogIn className="mr-2 h-4 w-4" />
                        <span>Sign In / Sign Up</span>
                    </DropdownMenuItem>
                     <DropdownMenuItem disabled>
                        <LogOut className="mr-2 h-4 w-4" />
                        <span>Sign Out</span>
                    </DropdownMenuItem>
                </DropdownMenuContent>
            </DropdownMenu>
            <DialogContent className="sm:max-w-[425px]">
              <DialogHeader>
                <DialogTitle>Profile</DialogTitle>
                <DialogDescription>
                  View your stats and manage your account.
                </DialogDescription>
              </DialogHeader>
              <div className="py-4 space-y-4">
                <div className="flex items-center gap-4">
                  <Avatar className="h-20 w-20">
                    <AvatarImage src="https://picsum.photos/100/100" alt="@username" data-ai-hint="avatar placeholder" />
                    <AvatarFallback>U</AvatarFallback>
                  </Avatar>
                  <div className="space-y-1">
                    <h3 className="text-lg font-semibold">GuestUser123</h3>
                    <p className="text-sm text-muted-foreground">
                      guest.user@example.com
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div className="rounded-lg border p-4">
                    <p className="text-sm text-muted-foreground">High Score</p>
                    <p className="text-2xl font-bold">1250</p>
                  </div>
                   <div className="rounded-lg border p-4">
                    <p className="text-sm text-muted-foreground">Rounds Played</p>
                    <p className="text-2xl font-bold">42</p>
                  </div>
                </div>
                <div>
                   <h4 className="text-md font-semibold mb-2">Badges</h4>
                   <div className="flex flex-wrap gap-2">
                        <Badge>Rookie</Badge>
                        <Badge variant="secondary">Collector</Badge>
                        <Badge variant="outline">Sharp Eye</Badge>
                   </div>
                </div>
                 <Button variant="outline" className="w-full">
                  Send Password Reset Email
                </Button>
              </div>
              <DialogFooter>
                <DialogClose asChild>
                  <Button>Close</Button>
                </DialogClose>
              </DialogFooter>
            </DialogContent>
        </Dialog>
      </header>
      <PokemonGame initialPokemonList={initialPokemonList} />
    </div>
  )
}

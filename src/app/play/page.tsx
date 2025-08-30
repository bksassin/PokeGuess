import { getFourPokemon } from '../actions';
import PokemonGame from './game';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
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
import { User, Trophy, Info, LogIn, LogOut } from 'lucide-react';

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
                        <User className="h-6 w-6 text-white" />
                        <span className="sr-only">Open user menu</span>
                    </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                    <DropdownMenuLabel>My Account</DropdownMenuLabel>
                    <DropdownMenuSeparator />
                    <DialogTrigger asChild>
                         <DropdownMenuItem>
                            <User className="mr-2 h-4 w-4" />
                            <span>Profile</span>
                        </DropdownMenuItem>
                    </DialogTrigger>
                    <DialogTrigger asChild>
                         <DropdownMenuItem>
                            <Trophy className="mr-2 h-4 w-4" />
                            <span>Highscores</span>
                        </DropdownMenuItem>
                    </DialogTrigger>
                     <DialogTrigger asChild>
                         <DropdownMenuItem>
                            <Info className="mr-2 h-4 w-4" />
                            <span>About</span>
                        </DropdownMenuItem>
                    </DialogTrigger>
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

            {/* Placeholder Dialog Content. We can swap this later. */}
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
      </header>
      <PokemonGame initialPokemonList={initialPokemonList} />
    </div>
  )
}
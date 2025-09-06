import type {Metadata} from 'next';
import './globals.css';
import { Toaster } from "@/components/ui/toaster";
import { AudioProvider } from '@/hooks/use-audio';

export const metadata: Metadata = {
  title: 'PokéGuess - Pokémon Card Trivia Game',
  description: 'Test your Pokémon TCG knowledge! Guess the Pokémon from the card art and climb the ranks to become the ultimate PokéGuess Master.',
   openGraph: {
    title: 'PokéGuess - Pokémon Card Trivia Game',
    description: 'Can you guess the Pokémon from its card art? Test your knowledge!',
    images: [
      {
        url: '/images/thumbnailpokeguess.png',
        width: 400,
        height: 150,
        alt: 'PokéGuess Logo',
      },
    ],
  },
  icons: {
    icon: '/favicon.ico',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&display=swap" rel="stylesheet" />
      </head>
      <body className="font-sans antialiased bg-gray-900">
        <AudioProvider>
          {children}
          <Toaster />
        </AudioProvider>
      </body>
    </html>
  );
}

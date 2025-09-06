
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Mail, User as UserIcon } from 'lucide-react';
import Link from 'next/link';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { updateUserProfile, getUserProfile } from '@/services/user';
import Image from 'next/image';
import { cn } from '@/lib/utils';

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

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [isProcessingLink, setIsProcessingLink] = useState(true);
  const [isNewUser, setIsNewUser] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  
  const router = useRouter();
  const { toast } = useToast();
  
  useEffect(() => {
    // This effect handles the initial auth state and the sign-in link processing.
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
        if (user) {
            // User is signed in.
            setCurrentUser(user);
            const userProfile = await getUserProfile(user.uid);
            if (!userProfile?.displayName) {
                // This is a new user or a user without a profile setup.
                setIsNewUser(true);
            } else {
                toast({ title: 'Success', description: 'Signed in successfully!' });
                router.push('/play');
            }
            setIsProcessingLink(false);
        } else {
            // No user is signed in. Check if this is a sign-in link.
            if (isSignInWithEmailLink(auth, window.location.href)) {
                let storedEmail = window.localStorage.getItem('emailForSignIn');
                if (!storedEmail) {
                    storedEmail = window.prompt('Please provide your email for confirmation');
                }

                if (storedEmail) {
                    try {
                        // The signInWithEmailLink function will trigger onAuthStateChanged again
                        await signInWithEmailLink(auth, storedEmail, window.location.href);
                        window.localStorage.removeItem('emailForSignIn');
                    } catch (error: any) {
                        toast({ title: 'Error', description: error.message, variant: 'destructive' });
                        setIsProcessingLink(false);
                    }
                } else {
                    toast({ title: 'Error', description: 'Email not found to complete sign-in.', variant: 'destructive' });
                    setIsProcessingLink(false);
                }
            } else {
                // Not a sign-in link and no user, so show the login form.
                setIsProcessingLink(false);
            }
        }
    });

    return () => unsubscribe();
  }, [router, toast]);


  const handleSendLink = async () => {
    if (!email) {
      toast({ title: 'Email Required', description: 'Please enter your email address.', variant: 'destructive' });
      return;
    }
    setIsLoading(true);
    const actionCodeSettings = {
      url: `https://whatsthatpokemon.com/login`,
      handleCodeInApp: true,
    };

    try {
      await sendSignInLinkToEmail(auth, email, actionCodeSettings);
      window.localStorage.setItem('emailForSignIn', email);
      setEmailSent(true);
      toast({ title: 'Check your email', description: 'A sign-in link has been sent to your email address.' });
    } catch (error: any) {
      toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleCompleteProfile = async () => {
    if (!username) {
        toast({ title: 'Trainer Name Required', description: 'Please choose a Trainer Name.', variant: 'destructive' });
        return;
    }
    if (/\s/.test(username)) {
        toast({ title: "Invalid Trainer Name", description: "Trainer Name cannot contain spaces.", variant: "destructive" });
        return;
    }
    if (!selectedAvatar) {
        toast({ title: 'Avatar Required', description: 'Please select an avatar.', variant: 'destructive' });
        return;
    }

    setIsLoading(true);
    const user = auth.currentUser;
    if (user) {
        try {
            await updateUserProfile(user, { displayName: username, photoURL: selectedAvatar });
            toast({ title: 'Welcome!', description: 'Your profile has been created.' });
            router.push('/play');
        } catch (error: any) {
            toast({ title: 'Error', description: error.message, variant: 'destructive' });
        } finally {
            setIsLoading(false);
        }
    } else {
        toast({ title: 'Error', description: 'User not found. Please sign in again.', variant: 'destructive' });
        setIsLoading(false);
        setIsNewUser(false); 
    }
  };
  
  if (isProcessingLink) {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-gray-900 text-white">
            <Loader2 className="h-12 w-12 animate-spin" />
            <p className="mt-4">Verifying your identity...</p>
        </div>
    );
  }

  if (isNewUser) {
    return (
        <div className="flex min-h-screen items-center justify-center bg-gray-900 p-4">
            <Card className="w-full max-w-md">
                <CardHeader>
                  <CardTitle>Complete Your Profile</CardTitle>
                  <CardDescription>
                    Choose your Trainer Name and Avatar to get started!
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="username-signup">Trainer Name</Label>
                    <div className="relative">
                        <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input
                        id="username-signup"
                        type="text"
                        placeholder="Trainer Name"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        disabled={isLoading}
                        className="pl-10"
                        />
                    </div>
                  </div>
                   <div className="space-y-2">
                    <Label>Choose your Avatar</Label>
                    <div className="grid grid-cols-4 gap-2">
                      {AVATAR_OPTIONS.map((url) => (
                        <button
                          key={url}
                          type="button"
                          onClick={() => setSelectedAvatar(url)}
                          className={cn(
                            'relative aspect-[63/88] w-full h-auto rounded-md overflow-hidden transition-all duration-200',
                            'ring-2 ring-transparent hover:ring-primary',
                            selectedAvatar === url && 'ring-primary ring-offset-2 ring-offset-background'
                          )}
                          disabled={isLoading}
                        >
                          <Image src={url} alt="Avatar" layout="fill" objectFit="cover" />
                        </button>
                      ))}
                    </div>
                  </div>
                  <Button onClick={handleCompleteProfile} className="w-full" disabled={isLoading}>
                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save Profile & Play
                  </Button>
                </CardContent>
            </Card>
        </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-900 p-4">
      <Card className="w-full max-w-md">
        <CardHeader>
          <CardTitle>{emailSent ? 'Check Your Email' : 'Sign In / Sign Up'}</CardTitle>
          <CardDescription>
            {emailSent
              ? `A sign-in link has been sent to ${email}. Click the link to complete sign-in.`
              : 'Enter your email to receive a passwordless sign-in link.'}
          </CardDescription>
        </CardHeader>
        {!emailSent && (
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="ash@ketch.um"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    className="pl-10"
                  />
                </div>
              </div>
              <Button onClick={handleSendLink} className="w-full" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Send Sign-In Link
              </Button>
            </CardContent>
        )}
        <CardContent>
            <div className="mt-6 text-center text-sm">
                <Link href="/" className="font-medium text-primary hover:text-primary/90">
                    Back to Home
                </Link>
            </div>
        </CardContent>
      </Card>
    </div>
  );
}


'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  sendSignInLinkToEmail,
  isSignInWithEmailLink,
  signInWithEmailLink,
  onAuthStateChanged,
  signInWithPopup,
  GoogleAuthProvider,
  linkWithCredential,
  EmailAuthProvider,
  fetchSignInMethodsForEmail,
  type AuthError,
  type User,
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
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [emailSent, setEmailSent] = useState(false);
  const [isProcessingLink, setIsProcessingLink] = useState(true);
  const [isNewUser, setIsNewUser] = useState(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  
  const router = useRouter();
  const { toast } = useToast();
  
   useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setCurrentUser(user);
        const userProfile = await getUserProfile(user.uid);
        
        // A user is "new" if they don't have a displayName OR if their photoURL isn't one of our game avatars.
        // This handles Google Sign-In, which auto-provides a name and photo.
        const hasGameAvatar = userProfile?.photoURL && AVATAR_OPTIONS.includes(userProfile.photoURL);

        if (!userProfile?.displayName || !hasGameAvatar) {
            // For Google users, pre-fill their name.
            if(user.displayName) {
                setUsername(user.displayName.split(' ')[0]);
            }
          setIsNewUser(true);
        } else {
          router.push('/play');
        }
        setIsProcessingLink(false);
      } else {
        // No user signed in, check for email link
        if (isSignInWithEmailLink(auth, window.location.href)) {
          let storedEmail = window.localStorage.getItem('emailForSignIn');
          if (!storedEmail) {
            storedEmail = window.prompt('Please provide your email for confirmation');
          }
          
          if (storedEmail) {
            try {
              await signInWithEmailLink(auth, storedEmail, window.location.href);
              window.localStorage.removeItem('emailForSignIn');
            } catch (error: any) {
              toast({ title: 'Error', description: error.message, variant: 'destructive' });
              setIsProcessingLink(false);
              router.push('/login');
            }
          } else {
            toast({ title: 'Error', description: 'Could not complete sign in. Email not found.', variant: 'destructive' });
            setIsProcessingLink(false);
          }
        } else {
          setIsProcessingLink(false);
          setCurrentUser(null);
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
      url: `${window.location.origin}/login`,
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

  const handleGoogleSignIn = async () => {
    setIsGoogleLoading(true);
    const provider = new GoogleAuthProvider();
    try {
      await signInWithPopup(auth, provider);
    } catch (error: any) {
         if (error.code === 'auth/account-exists-with-different-credential') {
             const email = error.customData?.email;
             if (email) {
                 toast({
                    title: 'Account Exists',
                    description: "An account already exists with this email. Please sign in with your original method to link your Google account.",
                    duration: 5000,
                 });
             }
         } else {
            toast({ title: 'Google Sign-In Error', description: error.message, variant: 'destructive' });
         }
    } finally {
        setIsGoogleLoading(false);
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
              : 'Enter your email to receive a passwordless sign-in link, or sign in with Google.'}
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
                    disabled={isLoading || isGoogleLoading}
                    className="pl-10"
                  />
                </div>
              </div>
              <Button onClick={handleSendLink} className="w-full" disabled={isLoading || isGoogleLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Send Sign-In Link
              </Button>
               <div className="relative">
                <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">- OR -</span>
                </div>
              </div>
              <button type="button" onClick={handleGoogleSignIn} className="w-full" disabled={isLoading || isGoogleLoading}>
                {isGoogleLoading ? <Loader2 className="mx-auto h-6 w-6 animate-spin" /> : <Image src="/images/google-login.svg" width={190} height={40} alt="Sign in with Google" className="mx-auto" />}
              </button>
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

    
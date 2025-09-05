
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signInWithPopup,
  GoogleAuthProvider,
  User,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Loader2, XIcon } from 'lucide-react';
import Link from 'next/link';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { getOrCreateUser, updateUserProfile } from '@/services/user';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import Image from 'next/image';
import { cn } from '@/lib/utils';

const MIN_PASSWORD_LENGTH = 6;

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

function ProfileSetupModal({ user, isOpen, onOpenChange, onProfileComplete }: { user: User | null; isOpen: boolean; onOpenChange: (open: boolean) => void; onProfileComplete: () => void; }) {
  const [username, setUsername] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    // Pre-fill with Google display name if available, removing spaces
    if (user?.displayName) {
      setUsername(user.displayName.replace(/\s/g, ''));
    }
  }, [user]);

  const handleProfileSetup = async () => {
    if (!user) return;
    if (!username.trim()) {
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
    const { success, message } = await updateUserProfile(user, { displayName: username.trim(), photoURL: selectedAvatar });
    
    if (success) {
      toast({ title: "Profile Complete!", description: "Welcome to PokéGuess!" });
      onProfileComplete();
    } else {
      toast({ title: "Error", description: message, variant: "destructive" });
    }
    setIsLoading(false);
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Complete Your Profile</DialogTitle>
          <DialogDescription>
            Choose your Trainer Name and an avatar to get started.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="username-setup">Trainer Name</Label>
            <Input
              id="username-setup"
              type="text"
              placeholder="PokeMaster123"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              disabled={isLoading}
            />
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
        </div>
        <DialogFooter>
          <Button onClick={handleProfileSetup} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Save and Play
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


function PasswordResetModal({ isOpen, onOpenChange, initialEmail }: { isOpen: boolean, onOpenChange: (open: boolean) => void, initialEmail: string }) {
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (initialEmail) {
      setEmail(initialEmail);
    }
  }, [initialEmail]);

  const handlePasswordReset = async () => {
    if (!email) {
      toast({
        title: 'Email Required',
        description: 'Please enter your email address to reset your password.',
        variant: 'destructive',
      });
      return;
    }
    setIsLoading(true);
    try {
      await sendPasswordResetEmail(auth, email);
      toast({
        title: 'Password Reset Email Sent',
        description: 'Check your inbox for instructions to reset your password.',
      });
      onOpenChange(false); // Close modal on success
    } catch (error: any) {
      toast({
        title: 'Error',
        description: error.message,
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Reset Password</DialogTitle>
          <DialogDescription>
            Enter your email address and we'll send you a link to reset your password.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="email-reset">Email</Label>
            <Input
              id="email-reset"
              type="email"
              placeholder="ash@ketch.um"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={isLoading}>Cancel</Button>
          <Button onClick={handlePasswordReset} disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Send Reset Email
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}


export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isPasswordResetModalOpen, setIsPasswordResetModalOpen] = useState(false);
  const [isProfileSetupModalOpen, setIsProfileSetupModalOpen] = useState(false);
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  
  const router = useRouter();
  const { toast } = useToast();

  const handleSignUp = async () => {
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
    if (password.length < MIN_PASSWORD_LENGTH) {
      toast({
        title: 'Password Too Short',
        description: `Your password must be at least ${MIN_PASSWORD_LENGTH} characters long.`,
        variant: 'destructive',
      });
      return;
    }
    if (password !== confirmPassword) {
      toast({
        title: 'Passwords Do Not Match',
        description: 'Please ensure your passwords match.',
        variant: 'destructive',
      });
      return;
    }
    setIsLoading(true);
    try {
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      await updateUserProfile(userCredential.user, { displayName: username, photoURL: selectedAvatar });

      toast({ title: 'Success', description: 'Account created successfully!' });
      router.push('/play');
    } catch (error: any) {
      const errorCode = error.code;
      if (errorCode === 'auth/email-already-in-use') {
          toast({
              title: 'Email in Use',
              description: 'This email address is already associated with an account.',
              variant: 'destructive',
          });
      } else {
          toast({
              title: 'Error',
              description: error.message,
              variant: 'destructive',
          });
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignIn = async () => {
    setIsLoading(true);
    setShowForgotPassword(false);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      toast({ title: 'Success', description: 'Signed in successfully!' });
      router.push('/play');
    } catch (error: any) {
      setShowForgotPassword(true);
      toast({
        title: 'Error',
        description: "Invalid email or password.",
        variant: 'destructive',
      });
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    const provider = new GoogleAuthProvider();
    try {
        const result = await signInWithPopup(auth, provider);
        const isNewUser = await getOrCreateUser(result.user);
        
        if (isNewUser) {
            setGoogleUser(result.user);
            setIsProfileSetupModalOpen(true);
        } else {
            toast({ title: "Welcome Back!", description: "Signed in successfully." });
            router.push('/play');
        }
    } catch (error: any) {
        toast({ title: 'Error', description: error.message, variant: 'destructive' });
    } finally {
        setIsLoading(false);
    }
  };


  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-900 p-4">
      <PasswordResetModal
        isOpen={isPasswordResetModalOpen}
        onOpenChange={setIsPasswordResetModalOpen}
        initialEmail={email}
      />
       <ProfileSetupModal
        user={googleUser}
        isOpen={isProfileSetupModalOpen}
        onOpenChange={setIsProfileSetupModalOpen}
        onProfileComplete={() => router.push('/play')}
      />
      <Tabs defaultValue="signin" className="w-full max-w-md">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="signin">Sign In</TabsTrigger>
          <TabsTrigger value="signup">Sign Up</TabsTrigger>
        </TabsList>
        <TabsContent value="signin">
          <Card>
            <CardHeader>
              <CardTitle>Welcome Back!</CardTitle>
              <CardDescription>Sign in to continue your journey.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <Button onClick={handleGoogleSignIn} variant="outline" className="w-full" disabled={isLoading}>
                 {isLoading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : (
                  <svg className="mr-2 h-4 w-4" aria-hidden="true" focusable="false" data-prefix="fab" data-icon="google" role="img" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 488 512">
                    <path fill="currentColor" d="M488 261.8C488 403.3 381.5 512 244 512 111.8 512 0 398.2 0 256S111.8 0 244 0c69.2 0 132 28.2 177.2 73.2L358.3 172.4C329.1 146.5 289.4 128 244 128c-79.5 0-144 64.5-144 144s64.5 144 144 144c85.9 0 118.5-62.8 123.4-96.2H244v-85.3h236.1c2.3 12.7 3.9 26.9 3.9 41.4z"></path>
                  </svg>
                )}
                Sign in with Google
              </Button>
               <div className="relative my-4">
                <div className="absolute inset-0 flex items-center">
                    <span className="w-full border-t" />
                </div>
                <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-background px-2 text-muted-foreground">
                    Or continue with
                    </span>
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="email-signin">Email</Label>
                <Input
                  id="email-signin"
                  type="email"
                  placeholder="ash@ketch.um"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password-signin">Password</Label>
                <Input
                  id="password-signin"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                />
              </div>
               {showForgotPassword && (
                 <Button variant="link" size="sm" className="p-0 h-auto" onClick={() => setIsPasswordResetModalOpen(true)} disabled={isLoading}>
                    Forgot Password?
                 </Button>
               )}
              <Button onClick={handleSignIn} className="w-full" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Sign In
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
        <TabsContent value="signup">
          <Card>
            <CardHeader>
              <CardTitle>Join the Challenge</CardTitle>
              <CardDescription>Create an account to save your score and compete.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
               <div className="space-y-2">
                <Label htmlFor="username-signup">Trainer Name</Label>
                <Input
                  id="username-signup"
                  type="text"
                  placeholder="PokeMaster123"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={isLoading}
                />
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
              <div className="space-y-2">
                <Label htmlFor="email-signup">Email</Label>
                <Input
                  id="email-signup"
                  type="email"
                  placeholder="ash@ketch.um"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  disabled={isLoading}
                />
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <Label htmlFor="password-signup">Password</Label>
                    <span className="text-xs text-muted-foreground">
                      (min. {MIN_PASSWORD_LENGTH} characters)
                    </span>
                </div>
                <Input
                  id="password-signup"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={isLoading}
                />
              </div>
               <div className="space-y-2">
                <Label htmlFor="confirm-password-signup">Confirm Password</Label>
                <Input
                  id="confirm-password-signup"
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  disabled={isLoading}
                />
              </div>
              <Button onClick={handleSignUp} className="w-full" disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Sign Up
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
        <div className="mt-6 text-center text-sm">
          <Link href="/" className="font-medium text-primary hover:text-primary/90">
            Back to Home
          </Link>
        </div>
      </Tabs>
    </div>
  );
}

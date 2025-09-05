
'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  User,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Loader2, Mail, User as UserIcon, Lock, Eye, EyeOff } from 'lucide-react';
import Link from 'next/link';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { updateUserProfile } from '@/services/user';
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
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              id="email-reset"
              type="email"
              placeholder="ash@ketch.um"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              disabled={isLoading}
              className="pl-10"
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
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [activeTab, setActiveTab] = useState('signup');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  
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

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-900 p-4">
      <PasswordResetModal
        isOpen={isPasswordResetModalOpen}
        onOpenChange={setIsPasswordResetModalOpen}
        initialEmail={email}
      />
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full max-w-md">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="signin">Sign In</TabsTrigger>
          <TabsTrigger value="signup">Sign Up</TabsTrigger>
        </TabsList>
        <TabsContent value="signin">
          <Card>
            <CardHeader>
              <CardTitle>Welcome Back!</CardTitle>
              <CardDescription>
                Sign in to continue your journey.
                <button onClick={() => setActiveTab('signup')} className="ml-1 text-sm text-primary hover:underline font-medium">Need an account?</button>
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
               <div className="space-y-2">
                <Label htmlFor="email-signin">Email</Label>
                <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                    id="email-signin"
                    type="email"
                    placeholder="ash@ketch.um"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    className="pl-10"
                    />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="password-signin">Password</Label>
                <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                    id="password-signin"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                    className="pl-10 pr-10"
                    placeholder="Password"
                    />
                    <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground"
                    >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                </div>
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
              <CardDescription>
                Create an account to save your score and compete.
                <button onClick={() => setActiveTab('signin')} className="ml-1 text-sm text-primary hover:underline font-medium">Already have an account? Sign In</button>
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
               <div className="space-y-2">
                <Label htmlFor="email-signup">Email</Label>
                <div className="relative">
                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                    id="email-signup"
                    type="email"
                    placeholder="ash@ketch.um"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    disabled={isLoading}
                    className="pl-10"
                    />
                </div>
              </div>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <Label htmlFor="password-signup">Password</Label>
                    <span className="text-xs text-muted-foreground">
                      (min. {MIN_PASSWORD_LENGTH} characters)
                    </span>
                </div>
                <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                    id="password-signup"
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    disabled={isLoading}
                    className="pl-10 pr-10"
                    />
                    <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground"
                    >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                </div>
              </div>
               <div className="space-y-2">
                <Label htmlFor="confirm-password-signup">Confirm Password</Label>
                <div className="relative">
                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                    id="confirm-password-signup"
                    type={showConfirmPassword ? 'text' : 'password'}
                    placeholder="Confirm Password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    disabled={isLoading}
                    className="pl-10 pr-10"
                    />
                    <button
                    type="button"
                    onClick={() => setShowConfirmPassword(!showConfirmPassword)}
                    className="absolute inset-y-0 right-0 flex items-center pr-3 text-muted-foreground hover:text-foreground"
                    >
                    {showConfirmPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                </div>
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

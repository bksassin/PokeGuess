
'use client';

import { useState, useEffect, use, useRef } from 'react';
import { useRouter } from 'next/navigation';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signInWithPopup,
  GoogleAuthProvider,
  updateProfile,
  sendPasswordResetEmail,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  type ConfirmationResult,
  type User as FirebaseUser,
} from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { Chrome, Loader2, Phone, Check, XIcon } from 'lucide-react';
import Link from 'next/link';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { getOrCreateUser, isUsernameTaken, updateUserDisplayName } from '@/services/user';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';


const MIN_PASSWORD_LENGTH = 6;


function SetTrainerNameModal({ user, isOpen, onOpenChange, onNameSet }: { user: FirebaseUser | null, isOpen: boolean, onOpenChange: (open: boolean) => void, onNameSet: () => void }) {
    const [trainerName, setTrainerName] = useState('');
    const [isLoading, setIsLoading] = useState(false);
    const { toast } = useToast();
  
    const handleSave = async () => {
      if (!user) return;
      if (!trainerName.trim()) {
        toast({ title: "Trainer Name Required", description: "Please choose a Trainer Name.", variant: "destructive" });
        return;
      }
       if (/\s/.test(trainerName)) {
        toast({ title: "Invalid Trainer Name", description: "Trainer Name cannot contain spaces.", variant: "destructive" });
        return;
      }
      setIsLoading(true);
      const { success, message } = await updateUserDisplayName(user.uid, trainerName.trim());
      if (success) {
        toast({ title: "Welcome!", description: "Your Trainer Name has been set." });
        onNameSet();
      } else {
        toast({ title: "Error", description: message, variant: "destructive" });
      }
      setIsLoading(false);
    };
  
    return (
      <Dialog open={isOpen} onOpenChange={onOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Choose Your Trainer Name</DialogTitle>
            <DialogDescription>
              This name will be displayed on leaderboards. Choose wisely!
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label htmlFor="new-trainer-name">Trainer Name</Label>
              <Input
                id="new-trainer-name"
                type="text"
                placeholder="PokeMaster123"
                value={trainerName}
                onChange={(e) => setTrainerName(e.target.value)}
                disabled={isLoading}
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={handleSave} disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              Save Name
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


function PhoneAuthModal({ isOpen, onOpenChange, onAuthSuccess }: { isOpen: boolean, onOpenChange: (open: boolean) => void, onAuthSuccess: () => void }) {
    const [step, setStep] = useState(1); // 1: Phone, 2: Verify, 3: Username
    const [phoneNumber, setPhoneNumber] = useState('');
    const [verificationCode, setVerificationCode] = useState('');
    const [username, setUsername] = useState('');
    const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
    const [isNewUser, setIsNewUser] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const { toast } = useToast();
    
    const setupRecaptcha = () => {
      if (!window.recaptchaVerifier) {
        window.recaptchaVerifier = new RecaptchaVerifier(auth, 'recaptcha-container', {
          'size': 'invisible',
        });
      }
    };
  
    const resetState = () => {
      setStep(1);
      setPhoneNumber('');
      setVerificationCode('');
      setUsername('');
      setConfirmationResult(null);
      setIsNewUser(false);
      setIsLoading(false);
    }

    const formatPhoneNumber = (number: string) => {
        const cleaned = ('' + number).replace(/\D/g, '');
        if (cleaned.startsWith('1') && cleaned.length === 11) {
          return `+${cleaned}`;
        }
        if (cleaned.length === 10) {
          return `+1${cleaned}`;
        }
        return number; // Return original if it doesn't fit US format
    };
  
    const handleSendVerificationCode = async () => {
      const formattedNumber = formatPhoneNumber(phoneNumber);
      if (!formattedNumber) {
        toast({ title: 'Phone Number Required', description: 'Please enter a valid phone number.', variant: 'destructive' });
        return;
      }
      setIsLoading(true);
      setupRecaptcha();
      try {
        const verifier = window.recaptchaVerifier;
        const result = await signInWithPhoneNumber(auth, formattedNumber, verifier);
        setConfirmationResult(result);
        setStep(2);
        toast({ title: 'Code Sent', description: 'A verification code has been sent to your phone.' });
      } catch (error: any) {
        console.error(error);
        toast({ title: 'Error', description: 'Could not send verification code. Please check the phone number and try again.', variant: 'destructive' });
      } finally {
        setIsLoading(false);
      }
    };
  
    const handleVerifyCode = async () => {
      if (!verificationCode) {
        toast({ title: 'Verification Code Required', description: 'Please enter the code sent to your phone.', variant: 'destructive' });
        return;
      }
      if (!confirmationResult) {
        toast({ title: 'Error', description: 'Please request a verification code first.', variant: 'destructive' });
        return;
      }
      setIsLoading(true);
      try {
        const userCredential = await confirmationResult.confirm(verificationCode);
        const userWasCreated = await getOrCreateUser(userCredential.user);
        
        if (userWasCreated) {
          setIsNewUser(true);
          setStep(3); // Go to username setup
        } else {
          toast({ title: 'Success', description: 'Signed in successfully!' });
          onAuthSuccess();
        }
      } catch (error: any) {
        toast({ title: 'Error', description: 'Invalid verification code.', variant: 'destructive' });
      } finally {
        setIsLoading(false);
      }
    };

    const handleUsernameSubmit = async () => {
        const user = auth.currentUser;
        if (!user) {
            toast({ title: 'Error', description: 'User not found. Please try again.', variant: 'destructive' });
            return;
        }
        if (!username.trim()) {
            toast({ title: 'Trainer Name Required', description: 'Please choose a Trainer Name.', variant: 'destructive' });
            return;
        }
        if (/\s/.test(username)) {
            toast({ title: "Invalid Trainer Name", description: "Trainer Name cannot contain spaces.", variant: "destructive" });
            return;
        }
        setIsLoading(true);
        const { success, message } = await updateUserDisplayName(user.uid, username.trim());
        if (success) {
            toast({ title: 'Welcome!', description: 'Your Trainer Name has been set.' });
            onAuthSuccess();
        } else {
            toast({ title: 'Error', description: message, variant: 'destructive' });
        }
        setIsLoading(false);
    }
  
    return (
      <Dialog open={isOpen} onOpenChange={(open) => { if (!open) resetState(); onOpenChange(open); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Continue with Phone</DialogTitle>
             <DialogDescription>
                {step === 1 && "Enter your phone number to sign in or create an account."}
                {step === 2 && "Enter the verification code sent to your phone."}
                {step === 3 && "Welcome! Please choose your unique Trainer Name to complete your account."}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4 py-4">
            {step === 1 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="phone-number">Phone Number</Label>
                  <Input
                    id="phone-number"
                    type="tel"
                    placeholder="e.g., 123-456-7890"
                    value={phoneNumber}
                    onChange={(e) => setPhoneNumber(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
                <Button onClick={handleSendVerificationCode} className="w-full" disabled={isLoading}>
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Send Code
                </Button>
              </div>
            )}
            {step === 2 && (
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="verification-code">Verification Code</Label>
                  <Input
                    id="verification-code"
                    type="text"
                    placeholder="123456"
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value)}
                    disabled={isLoading}
                  />
                </div>
                <Button onClick={handleVerifyCode} className="w-full" disabled={isLoading}>
                  {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                  Verify
                </Button>
                 <Button variant="link" size="sm" onClick={() => { setConfirmationResult(null); setStep(1); }} disabled={isLoading}>
                    Back to Phone Number
                </Button>
              </div>
            )}
            {step === 3 && (
                 <div className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="username-phone-signup">Trainer Name</Label>
                    <Input
                      id="username-phone-signup"
                      type="text"
                      placeholder="PokeMaster123"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      disabled={isLoading}
                    />
                  </div>
                  <Button onClick={handleUsernameSubmit} className="w-full" disabled={isLoading}>
                    {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                    Save & Play
                  </Button>
                </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    );
  }


export default function LoginPage() {
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isPhoneAuthModalOpen, setIsPhoneAuthModalOpen] = useState(false);
  const [isPasswordResetModalOpen, setIsPasswordResetModalOpen] = useState(false);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [isTrainerNameModalOpen, setIsTrainerNameModalOpen] = useState(false);
  const [googleUser, setGoogleUser] = useState<FirebaseUser | null>(null);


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
    const usernameExists = await isUsernameTaken(username);
    if (usernameExists) {
        toast({ title: 'Username Taken', description: 'This Trainer Name is already in use. Please choose another.', variant: 'destructive' });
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
      await getOrCreateUser(userCredential.user);
      await updateUserDisplayName(userCredential.user.uid, username);
      toast({ title: 'Success', description: 'Account created successfully!' });
      router.push('/play');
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
      const userCredential = await signInWithPopup(auth, provider);
      const isNewUser = await getOrCreateUser(userCredential.user);
      
      if (isNewUser) {
        // This is a brand new user, force them to set a Trainer Name
        setGoogleUser(userCredential.user);
        setIsTrainerNameModalOpen(true);
      } else {
        // This is a returning user
        toast({ title: 'Success', description: 'Signed in with Google successfully!' });
        router.push('/play');
      }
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
    <div className="flex min-h-screen items-center justify-center bg-gray-900 p-4">
      <div id="recaptcha-container"></div>
      <PasswordResetModal
        isOpen={isPasswordResetModalOpen}
        onOpenChange={setIsPasswordResetModalOpen}
        initialEmail={email}
      />
      <PhoneAuthModal
        isOpen={isPhoneAuthModalOpen}
        onOpenChange={setIsPhoneAuthModalOpen}
        onAuthSuccess={() => router.push('/play')}
      />
      <SetTrainerNameModal
        user={googleUser}
        isOpen={isTrainerNameModalOpen}
        onOpenChange={setIsTrainerNameModalOpen}
        onNameSet={() => router.push('/play')}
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
                Sign In with Email
              </Button>
               <Button onClick={() => setIsPhoneAuthModalOpen(true)} variant="secondary" className="w-full" disabled={isLoading}>
                 <Phone className="mr-2 h-4 w-4" />
                Continue with Phone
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
                Sign Up with Email
              </Button>
               <Button onClick={() => setIsPhoneAuthModalOpen(true)} variant="secondary" className="w-full" disabled={isLoading}>
                 <Phone className="mr-2 h-4 w-4" />
                Continue with Phone
              </Button>
            </CardContent>
          </Card>
        </TabsContent>

        {/* Shared elements */}
        <div className="relative mt-6">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-gray-600" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="bg-gray-900 px-2 text-gray-400">Or</span>
          </div>
        </div>
        <div className="mt-6">
          <Button onClick={handleGoogleSignIn} variant="outline" className="w-full" disabled={isLoading}>
            {isLoading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Chrome className="mr-2 h-5 w-5" /> }
            Continue with Google
          </Button>
        </div>
        <div className="mt-6 text-center text-sm">
          <Link href="/" className="font-medium text-primary hover:text-primary/90">
            Back to Home
          </Link>
        </div>
      </Tabs>
    </div>
  );
}

declare global {
    interface Window {
        recaptchaVerifier: RecaptchaVerifier;
    }
}

    

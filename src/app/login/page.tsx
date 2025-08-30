'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Chrome } from 'lucide-react';
import Link from 'next/link';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const handleSignUp = async () => {
    // Logic will be added in a future step
    console.log('Signing up with', email, password);
  };

  const handleSignIn = async () => {
    // Logic will be added in a future step
    console.log('Signing in with', email, password);
  };

  const handleGoogleSignIn = async () => {
    // Logic will be added in a future step
    console.log('Signing in with Google');
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-gray-900 p-4">
      <div className="w-full max-w-md space-y-6 rounded-lg bg-gray-800 p-8 shadow-lg">
        <div>
          <h2 className="text-center text-3xl font-bold tracking-tight text-white">
            Join the Challenge
          </h2>
          <p className="mt-2 text-center text-sm text-gray-400">
            Sign in to save your score and compete!
          </p>
        </div>
        <div className="space-y-4">
          <div>
            <Label htmlFor="email" className="text-gray-300">
              Email address
            </Label>
            <Input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="mt-1 block w-full"
              placeholder="ash@ketch.um"
            />
          </div>
          <div>
            <Label htmlFor="password"className="text-gray-300">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="mt-1 block w-full"
              placeholder="Choose a strong password"
            />
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <Button
            onClick={handleSignIn}
            className="w-full"
          >
            Sign In
          </Button>
          <Button
            onClick={handleSignUp}
            variant="outline"
            className="w-full"
          >
            Sign Up
          </Button>
        </div>
        <div className="relative">
          <Separator />
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-gray-600" />
          </div>
          <div className="relative flex justify-center text-sm">
            <span className="bg-gray-800 px-2 text-gray-400">
              Or continue with
            </span>
          </div>
        </div>
        <div>
          <Button
            onClick={handleGoogleSignIn}
            variant="outline"
            className="w-full"
          >
            <Chrome className="mr-2 h-5 w-5" />
            Sign in with Google
          </Button>
        </div>
         <div className="text-center text-sm">
          <Link href="/" className="font-medium text-primary hover:text-primary/90">
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
}

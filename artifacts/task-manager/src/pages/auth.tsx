import { useState } from 'react';
import { Link, useLocation } from 'wouter';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, ArrowRight, LockKeyhole } from 'lucide-react';
import {
  useLoginTaskManagerAccount, useRegisterTaskManagerAccount,
  getGetTaskManagerSessionQueryKey,
} from '@workspace/api-client-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { WeekworkMark } from '@/components/weekwork-mark';

const credentialsSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(254, 'Email is too long.'),
  password: z.string().min(8, 'Use at least 8 characters.').max(128, 'Password is too long.'),
});
type Credentials = z.infer<typeof credentialsSchema>;

function messageFrom(error: unknown) {
  if (error instanceof Error && error.message) return error.message;
  return 'We could not complete that request. Please try again.';
}

export function AuthPage({ mode }: { mode: 'sign-in' | 'register' }) {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [requestError, setRequestError] = useState('');
  const login = useLoginTaskManagerAccount();
  const register = useRegisterTaskManagerAccount();
  const isRegister = mode === 'register';
  const pending = login.isPending || register.isPending;
  const form = useForm<Credentials>({
    resolver: zodResolver(credentialsSchema),
    defaultValues: { email: '', password: '' },
  });

  const submit = (values: Credentials) => {
    setRequestError('');
    const action = isRegister ? register : login;
    action.mutate({ data: values }, {
      onSuccess: (session) => {
        queryClient.setQueryData(getGetTaskManagerSessionQueryKey(), session);
        navigate('/');
      },
      onError: (error) => setRequestError(messageFrom(error)),
    });
  };

  return (
    <main className="workbench-wash min-h-[100dvh] px-5 py-7 text-foreground sm:px-10">
      <div className="mx-auto flex max-w-6xl items-center justify-between">
        <Link href="/" className="focus-ring inline-flex items-center gap-2 sm:gap-3 rounded-sm" data-testid="link-home">
          <WeekworkMark size={30} />
          <span className="font-serif text-[18px] font-semibold tracking-tight sm:text-[21px]">Weekwork</span>
        </Link>
        <Link href="/" className="focus-ring flex items-center gap-2 rounded-sm text-sm text-muted-foreground hover:text-foreground" data-testid="link-back-workspace">
          <ArrowLeft size={15} /> Back to workspace
        </Link>
      </div>
      <section className="mx-auto grid max-w-5xl gap-14 py-16 sm:grid-cols-[1fr_380px] sm:items-center sm:py-24">
        <div className="fade-in">
          <p className="mb-5 font-mono text-[11px] uppercase tracking-[.18em] text-muted-foreground">Your own place to keep up</p>
          <h1 className="max-w-xl font-serif text-5xl leading-[1.06] tracking-tight sm:text-6xl">
            {isRegister ? <>Make room<br />for the work.</> : <>Pick up<br />where you left off.</>}
          </h1>
          <p className="mt-6 max-w-md text-base leading-7 text-muted-foreground">
            A quiet, private workbench for the assignments and little follow-ups that make a week yours.
          </p>
          <div className="mt-10 flex items-center gap-3 border-t border-border pt-5 text-sm text-muted-foreground">
            <LockKeyhole size={15} strokeWidth={1.7} />
            <span>Your tasks belong to your account.</span>
          </div>
        </div>
        <div className="glass-surface fade-in rounded-2xl p-6 shadow-sm sm:p-8">
          <div className="mb-7">
            <p className="font-mono text-[10px] uppercase tracking-[.18em] text-muted-foreground">{isRegister ? 'A fresh start' : 'Welcome back'}</p>
            <h2 className="mt-2 font-serif text-3xl">{isRegister ? 'Create your account' : 'Sign in'}</h2>
          </div>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(submit)} className="space-y-5" noValidate>
              <FormField control={form.control} name="email" render={({ field }) => (
                <FormItem>
                  <FormLabel>Email address</FormLabel>
                  <FormControl><Input {...field} type="email" autoComplete="email" placeholder="you@somewhere.com" data-testid="input-email" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              <FormField control={form.control} name="password" render={({ field }) => (
                <FormItem>
                  <FormLabel>Password</FormLabel>
                  <FormControl><Input {...field} type="password" autoComplete={isRegister ? 'new-password' : 'current-password'} placeholder={isRegister ? 'At least 8 characters' : 'Your password'} data-testid="input-password" /></FormControl>
                  <FormMessage />
                </FormItem>
              )} />
              {requestError && <p role="alert" className="rounded-md border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive" data-testid="status-auth-error">{requestError}</p>}
              <Button type="submit" className="h-11 w-full justify-between px-4" disabled={pending} data-testid="button-submit-auth">
                {pending ? 'One moment…' : isRegister ? 'Create account' : 'Sign in'}
                {!pending && <ArrowRight size={16} />}
              </Button>
            </form>
          </Form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {isRegister ? 'Already have an account?' : 'New to Weekwork?'}{' '}
            <Link href={isRegister ? '/sign-in' : '/register'} className="focus-ring rounded-sm font-semibold text-primary underline-offset-4 hover:underline" data-testid="link-auth-switch">
              {isRegister ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </div>
      </section>
      <footer className="mx-auto max-w-6xl border-t border-border pt-4 font-mono text-[10px] uppercase tracking-[.14em] text-muted-foreground">
        Private by default · Made for the work in front of you
      </footer>
    </main>
  );
}

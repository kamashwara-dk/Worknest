'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Field, Input } from '@/components/ui/Field';
import { rememberNext } from '@/lib/safeNext';
import { createClient } from '@/lib/supabase/client';
import { FormError, GoogleButton } from './GoogleButton';
import { PasswordInput } from './PasswordInput';

const email = z.string().trim().email('Enter a full email address');
const schema = z.object({ email, password: z.string().min(1, 'Enter your password') });
type FormValues = z.infer<typeof schema>;

export function LoginForm({ next, linkFailed }: { next: string; linkFailed: boolean }) {
  const [resetting, setResetting] = useState(false);
  const [sentTo, setSentTo] = useState<string>();
  const [error, setError] = useState(
    linkFailed ? 'That sign-in link didn’t work. It may have expired, or been opened in a different browser. Sign in here instead.' : undefined
  );
  const { register, handleSubmit, getValues, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { email: '', password: '' },
  });

  if (resetting) {
    return <ResetRequest initialEmail={getValues('email')} sentTo={sentTo} onSent={setSentTo} onBack={() => { setResetting(false); setSentTo(undefined); }} />;
  }

  const onSubmit = async (values: FormValues) => {
    setError(undefined);
    const { error: failure } = await createClient().auth.signInWithPassword(values);
    if (!failure) {
      // A full load makes sure nothing from a previous account is still in memory.
      window.location.assign(next);
      return new Promise(() => {});
    }
    setError(
      failure.code === 'email_not_confirmed'
        ? 'Confirm your email first. We sent you a link when you signed up.'
        : failure.code === 'invalid_credentials'
          ? 'That email and password don’t match. Try again, or reset your password.'
          : 'Sign-in didn’t work. Check your connection and try again.'
    );
  };

  return (
    <>
      <GoogleButton next={next} onError={setError} />
      <form noValidate className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
        <FormError>{error}</FormError>
        <Field label="Email" error={errors.email?.message}>
          {(field) => <Input {...field} type="email" autoComplete="email" {...register('email')} />}
        </Field>
        <Field label="Password" error={errors.password?.message}>
          {(field) => <PasswordInput {...field} autoComplete="current-password" {...register('password')} />}
        </Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>Sign in</Button>
      </form>
      <div className="mt-5 flex flex-wrap justify-between gap-3">
        <button type="button" className="text-teal underline" onClick={() => { setError(undefined); setResetting(true); }}>Forgot your password?</button>
        <Link href={`/register?next=${encodeURIComponent(next)}`} className="text-teal underline">Create an account</Link>
      </div>
    </>
  );
}

function ResetRequest({
  initialEmail, sentTo, onSent, onBack,
}: {
  initialEmail: string;
  sentTo?: string;
  onSent: (email: string) => void;
  onBack: () => void;
}) {
  const [value, setValue] = useState(initialEmail);
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  if (sentTo) {
    return (
      <div role="status">
        <h2 className="text-xl">Check your email</h2>
        <p className="mt-1">If {sentTo} has an account, a link to set a new password is on its way. Open it in this browser.</p>
        <Button variant="secondary" className="mt-5" onClick={onBack}>Back to sign in</Button>
      </div>
    );
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const parsed = email.safeParse(value);
        if (!parsed.success) return setError(parsed.error.issues[0].message);
        setLoading(true);
        rememberNext('/auth/reset-password');
        const { error: failure } = await createClient().auth.resetPasswordForEmail(parsed.data, {
          redirectTo: `${window.location.origin}/auth/callback`,
        });
        setLoading(false);
        if (failure) {
          return setError(failure.status === 429 ? 'Too many requests. Wait a minute and try again.' : 'The email was not sent. Try again in a moment.');
        }
        onSent(parsed.data);
      }}
    >
      <h2 className="text-xl">Reset your password</h2>
      <Field label="Email" error={error} hint="We’ll send you a link to set a new one.">
        {(field) => (
          <Input {...field} type="email" autoComplete="email" autoFocus value={value} onChange={(e) => { setValue(e.target.value); setError(undefined); }} />
        )}
      </Field>
      <div className="flex gap-2">
        <Button type="submit" loading={loading}>Send reset link</Button>
        <Button variant="secondary" onClick={onBack}>Back</Button>
      </div>
    </form>
  );
}

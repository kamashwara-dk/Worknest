'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Button } from '@/components/ui/Button';
import { Field, Input, Select } from '@/components/ui/Field';
import { rememberNext } from '@/lib/safeNext';
import { createClient } from '@/lib/supabase/client';
import { FormError, GoogleButton } from './GoogleButton';
import { PasswordInput } from './PasswordInput';

const DEPARTMENTS = [
  'Engineering', 'Product', 'Design', 'Marketing', 'Sales', 'HR', 'Finance', 'Operations', 'Legal', 'Customer Success',
];

const schema = z.object({
  name: z.string().trim().min(2, 'Enter your name').max(100),
  email: z.string().trim().email('Enter a full email address'),
  password: z.string().min(8, 'Use at least 8 characters'),
  department: z.string(),
});
type FormValues = z.infer<typeof schema>;

export function RegisterForm({ next }: { next: string }) {
  const [error, setError] = useState<string>();
  const [sentTo, setSentTo] = useState<string>();
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', email: '', password: '', department: '' },
  });
  const loginHref = `/login?next=${encodeURIComponent(next)}`;

  const onSubmit = async ({ email, password, name, department }: FormValues) => {
    setError(undefined);
    rememberNext(next);
    const { data, error: failure } = await createClient().auth.signUp({
      email,
      password,
      options: {
        data: { name, ...(department && { department }) },
        emailRedirectTo: `${window.location.origin}/auth/callback`,
      },
    });
    if (failure) {
      setError(
        failure.code === 'user_already_exists' ? 'That email already has an account. Sign in instead.'
          : failure.code === 'weak_password' ? 'Choose a harder password, with a mix of letters, numbers and symbols.'
          : failure.status === 429 ? 'Too many sign-ups right now. Wait a few minutes and try again.'
          : 'Your account was not created. Try again in a moment.'
      );
      return;
    }
    // Without a session, Supabase is waiting for the address to be confirmed.
    if (!data.session) return setSentTo(email);

    // Sends the welcome email. If this fails, the first page load creates the profile instead.
    await fetch('/api/auth/create-user', { method: 'POST' }).catch(() => undefined);
    window.location.assign(next);
    return new Promise(() => {});
  };

  if (sentTo) {
    return (
      <div role="status">
        <h2 className="text-xl">Check your email</h2>
        <p className="mt-1">We sent a link to {sentTo}. Open it in this browser to finish setting up your account.</p>
        <p className="mt-3 text-ink-soft">Nothing after a few minutes? Look in your spam folder. If you already have an account, sign in instead.</p>
        <Button asChild variant="secondary" className="mt-5"><Link href={loginHref}>Go to sign in</Link></Button>
      </div>
    );
  }

  return (
    <>
      <GoogleButton next={next} onError={setError} />
      <form noValidate className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
        <FormError>{error}</FormError>
        <Field label="Name" error={errors.name?.message}>
          {(field) => <Input {...field} autoComplete="name" {...register('name')} />}
        </Field>
        <Field label="Email" error={errors.email?.message}>
          {(field) => <Input {...field} type="email" autoComplete="email" {...register('email')} />}
        </Field>
        <Field label="Password" error={errors.password?.message} hint="At least 8 characters">
          {(field) => <PasswordInput {...field} autoComplete="new-password" {...register('password')} />}
        </Field>
        <Field label="Department (optional)">
          {(field) => (
            <Select {...field} {...register('department')}>
              <option value="">Choose one</option>
              {DEPARTMENTS.map((d) => <option key={d}>{d}</option>)}
            </Select>
          )}
        </Field>
        <Button type="submit" className="w-full" loading={isSubmitting}>Create account</Button>
      </form>
      <p className="mt-5">Already have an account? <Link href={loginHref} className="text-teal underline">Sign in</Link></p>
    </>
  );
}

'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/Button';
import { Field } from '@/components/ui/Field';
import { createClient } from '@/lib/supabase/client';
import { FormError } from './GoogleButton';
import { PasswordInput } from './PasswordInput';

export function ResetPasswordForm() {
  const [password, setPassword] = useState('');
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string>();
  const [loading, setLoading] = useState(false);

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        if (password.length < 8) return setFieldError('Use at least 8 characters');
        setLoading(true);
        const { error: failure } = await createClient().auth.updateUser({ password });
        if (!failure) return window.location.assign('/workspaces');
        setLoading(false);
        setError(
          failure.code === 'same_password' ? 'That is your current password. Choose a different one.'
            : failure.code === 'weak_password' ? 'Choose a harder password, with a mix of letters, numbers and symbols.'
            : 'Your password was not changed. Ask for a new reset link and try again.'
        );
      }}
    >
      <FormError>{error}</FormError>
      <Field label="New password" error={fieldError} hint="At least 8 characters">
        {(field) => (
          <PasswordInput
            {...field}
            autoFocus
            autoComplete="new-password"
            value={password}
            onChange={(e) => { setPassword(e.target.value); setFieldError(undefined); }}
          />
        )}
      </Field>
      <Button type="submit" className="w-full" loading={loading}>Save new password</Button>
    </form>
  );
}

'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { IconButton } from '@/components/ui/Button';
import { Input } from '@/components/ui/Field';

export function PasswordInput(props: React.ComponentProps<'input'>) {
  const [visible, setVisible] = useState(false);
  return (
    <span className="relative block">
      <Input {...props} type={visible ? 'text' : 'password'} className="pr-11" />
      <IconButton
        label={visible ? 'Hide password' : 'Show password'}
        size="icon-sm"
        className="absolute top-1 right-1"
        onClick={() => setVisible((v) => !v)}
      >
        {visible ? <EyeOff size={17} /> : <Eye size={17} />}
      </IconButton>
    </span>
  );
}

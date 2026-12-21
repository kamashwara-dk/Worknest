'use client';

import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { createClient } from '@/lib/supabase/client';

export function useSignOut() {
  const router = useRouter();
  return async () => {
    const { error } = await createClient().auth.signOut();
    if (error) {
      toast.error('Could not sign you out. Try again.');
      return;
    }
    router.push('/login');
    router.refresh();
  };
}

import { redirect } from 'next/navigation';
import { AppFrame } from '@/components/layout/AppFrame';
import { createClient } from '@/lib/supabase/server';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');
  return <AppFrame>{children}</AppFrame>;
}

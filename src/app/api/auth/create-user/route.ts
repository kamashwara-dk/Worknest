import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { provisionUser } from '@/server/provisionUser';
import { sendWelcomeEmail } from '@/lib/resend';

export async function POST() {
  const supabase = await createClient();
  const { data: { user: authUser } } = await supabase.auth.getUser();
  if (!authUser) {
    return NextResponse.json({ error: 'Not signed in' }, { status: 401 });
  }

  try {
    const { user, created } = await provisionUser(authUser);
    if (created) await sendWelcomeEmail(user.email, user.name);
    return NextResponse.json({ id: user.id });
  } catch (error) {
    console.error('Create user error:', error);
    return NextResponse.json({ error: 'Could not create the account' }, { status: 500 });
  }
}

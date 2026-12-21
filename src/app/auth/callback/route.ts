import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { provisionUser } from '@/server/provisionUser';
import { sendWelcomeEmail } from '@/lib/resend';
import { NEXT_COOKIE, safeNext } from '@/lib/safeNext';

function readCookie(request: NextRequest) {
  const raw = request.cookies.get(NEXT_COOKIE)?.value;
  if (!raw) return null;
  try {
    return decodeURIComponent(raw);
  } catch {
    return null;
  }
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get('code');
  const next = safeNext(searchParams.get('next') ?? readCookie(request));

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (!error && data.user) {
      const { user, created } = await provisionUser(data.user);
      if (created) await sendWelcomeEmail(user.email, user.name);

      const response = NextResponse.redirect(new URL(next, origin));
      response.cookies.delete(NEXT_COOKIE);
      return response;
    }
  }

  return NextResponse.redirect(new URL('/login?error=auth_callback_failed', origin));
}

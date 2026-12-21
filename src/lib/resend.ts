import { Resend } from 'resend';

const appUrl = () => process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** Shared email frame. `title` and `body` must already be escaped. */
function layout(title: string, body: string, action: { label: string; url: string }) {
  return `
    <div style="background:#EEF4F4;padding:32px 16px;font-family:Arial,sans-serif;color:#0E2A33;">
      <div style="max-width:520px;margin:0 auto;background:#fff;border:1px solid #D3DDDF;border-radius:8px;padding:32px;">
        <p style="margin:0 0 24px;font-weight:bold;color:#0F6F6C;">WorkNest</p>
        <h1 style="font-size:22px;line-height:1.3;margin:0 0 16px;">${title}</h1>
        <div style="font-size:16px;line-height:1.55;">${body}</div>
        <a href="${escapeHtml(action.url)}" style="display:inline-block;margin-top:24px;background:#0F6F6C;color:#fff;padding:12px 20px;border-radius:6px;text-decoration:none;font-weight:bold;">${action.label}</a>
      </div>
    </div>`;
}

/** Never throws: a failed email must not undo the action that triggered it. */
async function send(to: string, subject: string, html: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    console.warn('Resend is not configured; email skipped');
    return;
  }
  try {
    const { error } = await new Resend(apiKey).emails.send({
      from: process.env.RESEND_FROM_EMAIL ?? 'noreply@worknest.app',
      to,
      // Header text, not HTML: strip line breaks rather than escaping.
      subject: subject.replace(/[\r\n]+/g, ' '),
      html,
    });
    if (error) console.error('Email was not accepted:', error.message);
  } catch (error) {
    console.error('Failed to send email:', error);
  }
}

export async function sendWelcomeEmail(email: string, name: string) {
  await send(
    email,
    'Welcome to WorkNest',
    layout(
      'Your account is ready',
      `<p>Hi ${escapeHtml(name)},</p><p>Create a workspace for your team, or join one with a code from a colleague.</p>`,
      { label: 'Open WorkNest', url: `${appUrl()}/workspaces` }
    )
  );
}

export async function sendLeaveApprovalEmail(
  email: string,
  name: string,
  status: 'APPROVED' | 'REJECTED',
  leaveType: string,
  startDate: string,
  endDate: string,
  comments: string | undefined,
  workspaceSlug: string
) {
  const title = `Your leave request was ${status === 'APPROVED' ? 'approved' : 'declined'}`;
  await send(
    email,
    title,
    layout(
      title,
      `<p>Hi ${escapeHtml(name)},</p>
       <p>This covers your ${escapeHtml(leaveType.toLowerCase())} leave from ${escapeHtml(startDate)} to ${escapeHtml(endDate)}.</p>
       ${comments ? `<p>Note from your manager: ${escapeHtml(comments)}</p>` : ''}`,
      { label: 'View your leave', url: `${appUrl()}/w/${workspaceSlug}/leaves` }
    )
  );
}

export async function sendInvitationEmail(
  email: string,
  inviterName: string,
  workspaceName: string,
  inviteUrl: string
) {
  await send(
    email,
    `${inviterName} invited you to ${workspaceName} on WorkNest`,
    layout(
      `Join ${escapeHtml(workspaceName)} on WorkNest`,
      `<p>${escapeHtml(inviterName)} invited you to their workspace. The invitation expires in 7 days.</p>
       <p>If you were not expecting this, you can ignore it.</p>`,
      { label: 'View invitation', url: inviteUrl }
    )
  );
}

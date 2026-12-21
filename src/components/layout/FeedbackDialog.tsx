'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Textarea } from '@/components/ui/Field';
import { trpc } from '@/lib/trpc/client';

export function FeedbackDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [message, setMessage] = useState('');
  const submit = trpc.feedback.submit.useMutation({
    onSuccess: () => { toast.success('Feedback sent'); setMessage(''); onOpenChange(false); },
    onError: () => toast.error('Your feedback was not sent. Try again.'),
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Send feedback" description="It goes to the person who builds WorkNest." className="max-w-md">
      <form onSubmit={(e) => { e.preventDefault(); if (message.trim()) submit.mutate({ message: message.trim() }); }}>
        <Field label="What should change, or what works well?">
          {(field) => <Textarea {...field} rows={5} maxLength={500} value={message} onChange={(e) => setMessage(e.target.value)} />}
        </Field>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button type="submit" disabled={!message.trim()} loading={submit.isPending}>Send feedback</Button>
        </div>
      </form>
    </Dialog>
  );
}

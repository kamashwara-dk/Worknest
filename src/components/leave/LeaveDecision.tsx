'use client';

import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Textarea } from '@/components/ui/Field';
import { trpc } from '@/lib/trpc/client';

/** Approve or decline one pending request. Declining always needs a reason. */
export function LeaveDecision({ id, name }: { id: string; name: string }) {
  const utils = trpc.useUtils();
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string>();

  const refresh = () => {
    void utils.leaves.invalidate();
    void utils.plan.invalidate();
    void utils.analytics.invalidate();
  };
  // On failure the request may already have been decided elsewhere, so refresh either way.
  const onError = (e: { message: string }) => { toast.error(e.message); refresh(); };

  const approve = trpc.leaves.approve.useMutation({
    onSuccess: () => { toast.success(`Approved ${name}’s leave`); refresh(); },
    onError,
  });
  const decline = trpc.leaves.reject.useMutation({
    onSuccess: () => { toast.success(`Declined ${name}’s leave`); setDeclining(false); refresh(); },
    onError,
  });

  return (
    <div className="flex shrink-0 gap-2">
      <Button size="sm" loading={approve.isPending} aria-label={`Approve ${name}’s leave`} onClick={() => approve.mutate({ id })}>
        Approve
      </Button>
      <Button size="sm" variant="secondary" aria-label={`Decline ${name}’s leave`} onClick={() => setDeclining(true)}>
        Decline
      </Button>

      <Dialog open={declining} onOpenChange={setDeclining} title={`Decline ${name}’s leave`} className="max-w-md">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!reason.trim()) return setError('Give a reason so they know what to change');
            decline.mutate({ id, comments: reason.trim() });
          }}
        >
          <Field label="Reason" hint={`${name} will see this.`} error={error}>
            {(field) => (
              <Textarea {...field} rows={3} value={reason} onChange={(e) => { setReason(e.target.value); setError(undefined); }} />
            )}
          </Field>
          <div className="mt-5 flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeclining(false)}>Cancel</Button>
            <Button type="submit" variant="danger" loading={decline.isPending}>Decline request</Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}

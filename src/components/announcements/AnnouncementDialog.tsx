'use client';

import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Checkbox, Field, Input, Select, Textarea } from '@/components/ui/Field';
import { trpc } from '@/lib/trpc/client';
import { PRIORITY_LABEL } from '@/lib/utils';

const schema = z.object({
  title: z.string().trim().min(1, 'Give it a title').max(200, 'Keep the title under 200 characters'),
  body: z.string().trim().min(1, 'Write the announcement'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
  expiresAt: z.string(),
  pinned: z.boolean(),
});
type FormValues = z.infer<typeof schema>;

function AnnouncementForm({ everywhere, close }: { everywhere: boolean; close: () => void }) {
  const utils = trpc.useUtils();
  const { register, handleSubmit, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { title: '', body: '', priority: 'MEDIUM', expiresAt: '', pinned: false },
  });
  const options = {
    onSuccess: () => { toast.success('Announcement posted'); void utils.announcements.invalidate(); close(); },
    onError: (e: { message: string }) => toast.error(e.message),
  };
  const toWorkspace = trpc.announcements.create.useMutation(options);
  const toEveryone = trpc.announcements.global.create.useMutation(options);

  const onSubmit = ({ expiresAt, ...values }: FormValues) => {
    // The chosen day is the last one it shows, in the author's own timezone.
    const payload = { ...values, expiresAt: expiresAt ? new Date(`${expiresAt}T23:59:59`) : undefined };
    if (everywhere) toEveryone.mutate(payload);
    else toWorkspace.mutate(payload);
  };

  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit(onSubmit)}>
      <Field label="Title" error={errors.title?.message}>
        {(field) => <Input {...field} autoFocus {...register('title')} />}
      </Field>
      <Field label="Announcement" error={errors.body?.message}>
        {(field) => <Textarea {...field} rows={5} {...register('body')} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Priority">
          {(field) => (
            <Select {...field} {...register('priority')}>
              {Object.entries(PRIORITY_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Last day to show it" hint="Leave empty to keep it up">
          {(field) => <Input {...field} type="date" {...register('expiresAt')} />}
        </Field>
      </div>
      <Checkbox label="Pin to the top" {...register('pinned')} />
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={close}>Cancel</Button>
        <Button type="submit" loading={toWorkspace.isPending || toEveryone.isPending}>Post announcement</Button>
      </div>
    </form>
  );
}

export function AnnouncementDialog({
  open, everywhere, onClose,
}: {
  open: boolean;
  everywhere: boolean;
  onClose: () => void;
}) {
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="New announcement"
      description={everywhere ? 'Every WorkNest user in every workspace will see this.' : 'Everyone in this workspace will be notified.'}
    >
      <AnnouncementForm everywhere={everywhere} close={onClose} />
    </Dialog>
  );
}

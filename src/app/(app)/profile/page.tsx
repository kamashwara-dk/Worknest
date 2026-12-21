'use client';

import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { toast } from 'sonner';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { Field, Input, Textarea } from '@/components/ui/Field';
import { ErrorState, PageHeader, SkeletonList } from '@/components/ui/Page';
import { createClient } from '@/lib/supabase/client';
import { trpc } from '@/lib/trpc/client';
import type { Me } from '@/types';

const link = z.string().trim().refine(
  (v) => v === '' || (/^https?:\/\//i.test(v) && URL.canParse(v)),
  'Paste the full link, starting with https://'
);
const schema = z.object({
  name: z.string().trim().min(1, 'Enter your name').max(100),
  designation: z.string().trim().max(100),
  department: z.string().trim().max(100),
  phone: z.string().trim().max(20, 'That number is too long'),
  bio: z.string().trim().max(300, 'Keep it under 300 characters'),
  linkedinUrl: link,
  githubUrl: link,
  twitterUrl: link,
  websiteUrl: link,
});
type FormValues = z.infer<typeof schema>;

const LINKS = [
  ['linkedinUrl', 'LinkedIn'], ['githubUrl', 'GitHub'], ['twitterUrl', 'Twitter'], ['websiteUrl', 'Website'],
] as const;

const PHOTO_TYPES: Record<string, string> = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif' };

export default function ProfilePage() {
  const me = trpc.users.me.useQuery();
  return (
    <>
      <PageHeader title="My profile" description="People in your workspaces can see this." />
      {me.isLoading ? <SkeletonList /> : me.data
        ? <div className="max-w-2xl space-y-10"><Photo me={me.data} /><Details me={me.data} /></div>
        : <ErrorState onRetry={() => void me.refetch()} />}
    </>
  );
}

function Photo({ me }: { me: Me }) {
  const utils = trpc.useUtils();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const update = trpc.users.updateProfile.useMutation();

  const upload = async (file: File) => {
    const extension = PHOTO_TYPES[file.type];
    if (!extension) return toast.error('Choose a PNG, JPEG, WebP or GIF image.');
    if (file.size > 5 * 1024 * 1024) return toast.error('Choose an image smaller than 5 MB.');

    setBusy(true);
    try {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Signed out');
      const path = `avatars/${user.id}.${extension}`;
      const { error } = await supabase.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type });
      if (error) throw error;
      const { data } = supabase.storage.from('avatars').getPublicUrl(path);
      // The path is reused, so the version stops browsers showing the previous photo.
      await update.mutateAsync({ avatar: `${data.publicUrl}?v=${Date.now()}` });
      await utils.users.invalidate();
      toast.success('Photo updated');
    } catch (error) {
      console.error('Photo upload failed:', error);
      toast.error('Your photo was not uploaded. Try again in a moment.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex items-center gap-5">
      <Avatar name={me.name} src={me.avatar} size="xl" />
      <div>
        <Button variant="secondary" loading={busy} onClick={() => input.current?.click()}>Change photo</Button>
        <p className="mt-1.5 text-sm text-ink-soft">Up to 5 MB</p>
        <input
          ref={input}
          type="file"
          aria-label="Profile photo"
          accept={Object.keys(PHOTO_TYPES).join(',')}
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = '';
            if (file) void upload(file);
          }}
        />
      </div>
    </div>
  );
}

function Details({ me }: { me: Me }) {
  const utils = trpc.useUtils();
  const { register, handleSubmit, reset, formState: { errors, isDirty } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: {
      name: me.name,
      designation: me.designation ?? '',
      department: me.department ?? '',
      phone: me.phone ?? '',
      bio: me.bio ?? '',
      linkedinUrl: me.linkedinUrl ?? '',
      githubUrl: me.githubUrl ?? '',
      twitterUrl: me.twitterUrl ?? '',
      websiteUrl: me.websiteUrl ?? '',
    },
  });
  const save = trpc.users.updateProfile.useMutation({
    onSuccess: (_saved, values) => {
      toast.success('Profile saved');
      reset(values as FormValues);
      void utils.users.invalidate();
    },
    onError: (e) => toast.error(e.message),
  });

  return (
    <form noValidate className="space-y-5" onSubmit={handleSubmit((values) => save.mutate(values))}>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name" error={errors.name?.message}>
          {(field) => <Input {...field} autoComplete="name" {...register('name')} />}
        </Field>
        <Field label="Email">{(field) => <Input {...field} value={me.email} disabled readOnly />}</Field>
        <Field label="Job title" error={errors.designation?.message}>
          {(field) => <Input {...field} autoComplete="organization-title" {...register('designation')} />}
        </Field>
        <Field label="Department" error={errors.department?.message}>
          {(field) => <Input {...field} {...register('department')} />}
        </Field>
        <Field label="Phone" error={errors.phone?.message}>
          {(field) => <Input {...field} type="tel" autoComplete="tel" {...register('phone')} />}
        </Field>
      </div>
      <Field label="About you" error={errors.bio?.message}>
        {(field) => <Textarea {...field} rows={3} {...register('bio')} />}
      </Field>
      <fieldset>
        <legend className="mb-3 font-display text-lg font-bold">Links</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          {LINKS.map(([name, label]) => (
            <Field key={name} label={label} error={errors[name]?.message}>
              {(field) => <Input {...field} type="url" inputMode="url" {...register(name)} />}
            </Field>
          ))}
        </div>
      </fieldset>
      <Button type="submit" loading={save.isPending} disabled={!isDirty}>Save profile</Button>
    </form>
  );
}

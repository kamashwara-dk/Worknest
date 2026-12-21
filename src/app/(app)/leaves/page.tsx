'use client';

import { useState } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Plus } from 'lucide-react';
import { toast } from 'sonner';
import { LeaveCalendar } from '@/components/leave/LeaveCalendar';
import { LeaveDecision } from '@/components/leave/LeaveDecision';
import { ClashNote } from '@/components/plan/HandoverDialog';
import { Avatar } from '@/components/ui/Avatar';
import { Count, LeaveStatusBadge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Field, Input, Select, Textarea } from '@/components/ui/Field';
import { EmptyState, ErrorState, PageHeader, SkeletonList } from '@/components/ui/Page';
import { Tab, Tabs, TabsContent, TabsList } from '@/components/ui/Tabs';
import { trpc } from '@/lib/trpc/client';
import { dayFromInput, formatDayRange, isManagerRole, LEAVE_TYPE_LABEL, todayAsDay } from '@/lib/utils';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import type { LeaveRequest } from '@/types';

const schema = z
  .object({
    type: z.enum(['SICK', 'CASUAL', 'EARNED', 'MATERNITY', 'PATERNITY', 'UNPAID']),
    startDate: z.string().min(1, 'Choose the first day'),
    endDate: z.string().min(1, 'Choose the last day'),
    reason: z.string().trim().min(10, 'Write at least 10 characters').max(500, 'Keep it under 500 characters'),
  })
  .refine((v) => !v.startDate || !v.endDate || v.endDate >= v.startDate, {
    message: 'The last day must be on or after the first day',
    path: ['endDate'],
  });
type FormValues = z.infer<typeof schema>;

function RequestForm({ close }: { close: () => void }) {
  const utils = trpc.useUtils();
  const { register, handleSubmit, control, formState: { errors } } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { type: 'CASUAL', startDate: '', endDate: '', reason: '' },
  });
  const [startDate, endDate] = useWatch({ control, name: ['startDate', 'endDate'] });
  const hasDates = !!startDate && !!endDate && endDate >= startDate;
  const { data: clashes } = trpc.plan.clashes.useQuery(
    { from: dayFromInput(startDate || '2000-01-01'), to: dayFromInput(endDate || '2000-01-01') },
    { enabled: hasDates }
  );
  const clashCount = hasDates ? clashes?.tasks.length ?? 0 : 0;
  const request = trpc.leaves.request.useMutation({
    onSuccess: () => { toast.success('Leave requested'); void utils.leaves.invalidate(); close(); },
    onError: (e) => toast.error(e.message),
  });

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={handleSubmit((v) =>
        request.mutate({ ...v, startDate: dayFromInput(v.startDate), endDate: dayFromInput(v.endDate) }))}
    >
      <Field label="Type of leave">
        {(field) => (
          <Select {...field} {...register('type')}>
            {Object.entries(LEAVE_TYPE_LABEL).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        )}
      </Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="First day" error={errors.startDate?.message}>
          {(field) => <Input {...field} type="date" {...register('startDate')} />}
        </Field>
        <Field label="Last day" error={errors.endDate?.message}>
          {(field) => <Input {...field} type="date" {...register('endDate')} />}
        </Field>
      </div>
      {clashCount > 0 && (
        <p role="status" className="rounded-md border border-marigold bg-marigold-wash px-3 py-2 text-on-marigold">
          <span className="font-semibold">You have {clashCount} {clashCount === 1 ? 'task' : 'tasks'} due on those days.</span>{' '}
          You can hand {clashCount === 1 ? 'it' : 'them'} over once your leave is approved.
        </p>
      )}
      <Field label="Reason" hint="Only you and your managers can see this." error={errors.reason?.message}>
        {(field) => <Textarea {...field} rows={3} {...register('reason')} />}
      </Field>
      <div className="flex justify-end gap-2">
        <Button variant="secondary" onClick={close}>Cancel</Button>
        <Button type="submit" loading={request.isPending}>Request leave</Button>
      </div>
    </form>
  );
}

function LeaveRow({ leave, showPerson, action, note }: {
  leave: LeaveRequest; showPerson?: boolean; action?: React.ReactNode; note?: React.ReactNode;
}) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5">
      {showPerson && <Avatar name={leave.user.name} src={leave.user.avatar} size="md" />}
      <div className="min-w-48 flex-1">
        <p className="font-semibold">
          {showPerson ? `${leave.user.name}, ` : ''}{formatDayRange(leave.startDate, leave.endDate)}
        </p>
        <p className="text-[0.9375rem] break-words text-ink-soft">{LEAVE_TYPE_LABEL[leave.type]}: {leave.reason}</p>
        {leave.comments && <p className="text-[0.9375rem] break-words">Note: {leave.comments}</p>}
      </div>
      {leave.status !== 'PENDING' || !showPerson ? <LeaveStatusBadge status={leave.status} /> : null}
      {action}
      {note}
    </li>
  );
}

const listClass = 'divide-y divide-line rounded-lg border border-line bg-surface px-5 shadow-card';

const awayFrom = (leave: LeaveRequest, isMe: boolean) =>
  ({ userId: leave.user.id, name: leave.user.name, isMe, startDate: leave.startDate, endDate: leave.endDate });

export default function LeavesPage() {
  const utils = trpc.useUtils();
  const isManager = isManagerRole(useWorkspaceStore((s) => s.workspaceRole));
  const today = todayAsDay();
  const { data: me } = trpc.users.me.useQuery();
  const [requesting, setRequesting] = useState(false);

  const mine = trpc.leaves.list.useQuery({ all: false });
  const all = trpc.leaves.list.useQuery({ all: true }, { enabled: isManager });
  const pending = all.data?.filter((l) => l.status === 'PENDING') ?? [];
  const decided = all.data?.filter((l) => l.status !== 'PENDING') ?? [];

  const cancel = trpc.leaves.cancel.useMutation({
    onSuccess: () => { toast.success('Request cancelled'); void utils.leaves.invalidate(); },
    onError: (e) => { toast.error(e.message); void utils.leaves.invalidate(); },
  });

  return (
    <>
      <PageHeader
        title="Leave"
        description="Who is away, and the time off you have asked for."
        actions={<Button onClick={() => setRequesting(true)}><Plus size={18} aria-hidden /> Request leave</Button>}
      />

      <Tabs defaultValue="calendar">
        <TabsList className="mb-6">
          <Tab value="calendar">Calendar</Tab>
          <Tab value="mine">My requests</Tab>
          {isManager && <Tab value="review">To review <Count value={pending.length} /></Tab>}
        </TabsList>

        <TabsContent value="calendar"><LeaveCalendar /></TabsContent>

        <TabsContent value="mine">
          {mine.isLoading ? (
            <SkeletonList rows={3} />
          ) : mine.isError ? (
            <ErrorState message={mine.error.message} onRetry={() => void mine.refetch()} />
          ) : mine.data!.length === 0 ? (
            <EmptyState title="You have no leave requests" action={<Button onClick={() => setRequesting(true)}>Request leave</Button>}>
              Your managers are told as soon as you send one.
            </EmptyState>
          ) : (
            <ul className={listClass}>
              {mine.data!.map((leave) => (
                <LeaveRow
                  key={leave.id}
                  leave={leave}
                  note={leave.status === 'APPROVED' && leave.endDate >= today && <ClashNote className="w-full" away={awayFrom(leave, true)} />}
                  action={leave.status === 'PENDING' && (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={cancel.isPending && cancel.variables?.id === leave.id}
                      onClick={() => cancel.mutate({ id: leave.id })}
                    >
                      Cancel request
                    </Button>
                  )}
                />
              ))}
            </ul>
          )}
        </TabsContent>

        {isManager && (
          <TabsContent value="review">
            {all.isLoading ? (
              <SkeletonList rows={3} />
            ) : all.isError ? (
              <ErrorState message={all.error.message} onRetry={() => void all.refetch()} />
            ) : (
              <>
                {pending.length === 0 ? (
                  <EmptyState title="Nothing to review">New requests from your team will appear here.</EmptyState>
                ) : (
                  <ul className={listClass}>
                    {pending.map((leave) => (
                      <LeaveRow
                        key={leave.id}
                        leave={leave}
                        showPerson
                        action={<LeaveDecision id={leave.id} name={leave.user.name} />}
                        note={<ClashNote className="w-full" away={awayFrom(leave, leave.user.id === me?.id)} />}
                      />
                    ))}
                  </ul>
                )}
                {decided.length > 0 && (
                  <>
                    <h2 className="mt-10 mb-1 text-xl">Decided</h2>
                    <ul className={listClass}>{decided.map((leave) => <LeaveRow key={leave.id} leave={leave} showPerson />)}</ul>
                  </>
                )}
              </>
            )}
          </TabsContent>
        )}
      </Tabs>

      <Dialog open={requesting} onOpenChange={setRequesting} title="Request leave"><RequestForm close={() => setRequesting(false)} /></Dialog>
    </>
  );
}

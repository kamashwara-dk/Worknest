import type { inferRouterOutputs } from '@trpc/server';
import type { AppRouter } from '@/server/routers/_app';

type Outputs = inferRouterOutputs<AppRouter>;

export type { TaskStatus, Priority, LeaveType, LeaveStatus, WorkspaceRole } from '@prisma/client';

// Derived from the API so the UI can never drift from what the server returns.
export type Task = Outputs['tasks']['list']['tasks'][number];
export type Member = Outputs['users']['list'][number];
export type Me = Outputs['users']['me'];
export type LeaveRequest = Outputs['leaves']['list'][number];
export type Conversation = Outputs['chat']['dm']['conversations'][number];
export type Channel = Outputs['chat']['channels']['list'][number];
export type DocumentSummary = Outputs['documents']['list'][number];
export type DocumentDetail = Outputs['documents']['byId'];
export type Announcement = Outputs['announcements']['list'][number];
export type Note = Outputs['notes']['list'][number];
export type Notification = Outputs['notifications']['list']['notifications'][number];

type ApiMessage = Outputs['chat']['dm']['messages']['messages'][number];
/** Realtime rows arrive without the joined sender, so it is optional here. */
export type Message = Omit<ApiMessage, 'sender'> & {
  sender?: Pick<ApiMessage['sender'], 'id' | 'name' | 'avatar'>;
};

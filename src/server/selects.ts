import { Prisma } from '@prisma/client';

/** The only user fields that may be embedded in another record (tasks, messages, …). */
export const publicUser = {
  id: true,
  name: true,
  email: true,
  avatar: true,
  designation: true,
  department: true,
} satisfies Prisma.UserSelect;

/** What teammates see in the workspace directory. */
export const memberProfile = {
  ...publicUser,
  phone: true,
  bio: true,
  linkedinUrl: true,
  twitterUrl: true,
  githubUrl: true,
  websiteUrl: true,
} satisfies Prisma.UserSelect;

/** Workspace fields safe for every member. The join code is owner-only. */
export const publicWorkspace = {
  id: true,
  name: true,
  slug: true,
  logoUrl: true,
} satisfies Prisma.WorkspaceSelect;

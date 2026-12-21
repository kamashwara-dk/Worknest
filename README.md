# WorkNest

WorkNest puts a team's week in one place: who is away, what is due, and the chat and documents around it. Each team has its own workspace, and nothing is shared between workspaces.

Live at [worknest-ai.vercel.app](https://worknest-ai.vercel.app).

## What it does

| Area | What people can do |
|---|---|
| This week | See every day's due tasks and who is away, then what is waiting for them |
| Tasks | Use a board or a list, drag cards or move them from the keyboard, filter by person and priority |
| Quick add | Type a task as you would say it: "Send the invoices to Milo Friday urgent #finance" |
| Workload | See how much each person has due on each day, and hand over what falls due while someone is away |
| Catch-up | Come back from time off to a summary of what was finished, assigned and announced |
| Leave | Request time off, approve or decline it, and see a month calendar of who is away |
| Chat | Talk in channels and direct messages, with unread counts and online status |
| Documents | Write rich text that saves as you type, private until shared |
| People and settings | Look someone up, invite by email, link or code, change roles, remove people |
| Announcements | Post to a workspace, or to everyone as a WorkNest administrator |
| Analytics | See what was created and finished, and download it as CSV |
| My notes | Keep private notes that follow you between workspaces |

Press Ctrl+K (or Cmd+K) anywhere in a workspace to search tasks, documents and people.

The sun or moon button at the top of each page switches between the light and dark themes. WorkNest works on phones, tablets and desktops in either orientation, and can be installed as an app: open the account menu and choose **Install the app**.

## Run it locally

You need Node 20 or newer and a Supabase project.

1. Install the packages.

   ```bash
   git clone https://github.com/kamashwara-dk/Worknest.git
   cd Worknest
   npm install
   ```

2. Create `.env.local`.

   ```bash
   NEXT_PUBLIC_SUPABASE_URL=
   NEXT_PUBLIC_SUPABASE_ANON_KEY=
   SUPABASE_SERVICE_ROLE_KEY=      # only used by the signed-in browser tests

   DATABASE_URL="postgresql://...:6543/postgres?pgbouncer=true&connection_limit=5"
   DIRECT_URL="postgresql://...:5432/postgres"

   NEXT_PUBLIC_APP_URL=http://localhost:3000

   # Optional. Without these, join codes are not rate limited and no email is sent.
   UPSTASH_REDIS_REST_URL=
   UPSTASH_REDIS_REST_TOKEN=
   RESEND_API_KEY=
   RESEND_FROM_EMAIL=
   ```

3. Create the tables in a **new, empty** database.

   ```bash
   npm run db:push
   ```

4. Open the Supabase SQL editor and run [`prisma/sql/001_realtime_security_storage.sql`](prisma/sql/001_realtime_security_storage.sql). It turns on live chat and notifications, row-level security, profile photo storage and indexes. Without it the app still works, but chat refreshes every few seconds instead of instantly and photos cannot be uploaded.

5. In Supabase, under Authentication, add `http://localhost:3000/auth/callback` to the redirect URLs. Turn on Google if you want it.

6. Start the app with `npm run dev` and open http://localhost:3000.

> `npm run db:seed` deletes everything in the database before adding sample data. It refuses to run unless `CONFIRM_WIPE_DATABASE` is set to the database host.

## Check your changes

```bash
npm run type-check
npm run lint
npm test                 # permissions, workspace isolation, utilities; no database needed
npm run build && npm run test:e2e
```

The browser tests cover the public pages by default. To include the signed-in ones, set `E2E_SIGNED_IN=1`. They create two temporary accounts and a workspace named "E2E test workspace" **in the database from `.env.local`**, then delete exactly those. They never send email.

## Roles

| | Member | Manager | Admin | Owner |
|---|---|---|---|---|
| Work with tasks, chat, documents and their own leave | Yes | Yes | Yes | Yes |
| Approve leave, post announcements, create channels, invite by email | | Yes | Yes | Yes |
| See private channels | | Yes | Yes | Yes |
| Change roles, remove people, rename the workspace | | | Yes | Yes |
| See the join code, make invite links, delete the workspace | | | | Yes |

A task can be deleted by whoever created it or by the owner. The server checks every one of these; hiding a button is only a convenience.

## How the code is laid out

```
prisma/schema.prisma      tables
prisma/sql/               database settings Prisma cannot express
src/app/                  routes; /w/[slug]/* pages re-export the ones in (app)
src/components/ui/        buttons, fields, dialogs and other shared parts
src/components/week/      the week strip, used on the landing page and dashboard
src/server/routers/       the API (tRPC); every query is scoped to a workspace
src/server/selects.ts     the only user fields the API may return
src/app/globals.css       colours and type, light and dark
tests/unit, tests/e2e     Jest and Playwright
```

Built with Next.js 16, React 19, TypeScript, Tailwind CSS 4, tRPC, Prisma and Supabase. [PROJECT_DETAILS.md](PROJECT_DETAILS.md) goes deeper.

## Deploy

Import the repository in Vercel and add the variables above. `vercel.json` runs the server in Seoul (`icn1`), next to the Supabase database. If you use a database elsewhere, change it to the nearest region: every query makes the trip.

## Licence

MIT

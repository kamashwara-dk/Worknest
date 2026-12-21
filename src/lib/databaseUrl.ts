/**
 * Supabase's pooler listens on two ports. 5432 (session mode) gives each client its own
 * connection and refuses everyone past the fifteenth, which a few serverless instances use
 * up at once. 6543 (transaction mode) shares connections between clients, so the app always
 * uses that one, whichever was configured. Other databases are left alone.
 */
export function pooledDatabaseUrl(configured: string | undefined): string | undefined {
  if (!configured || !URL.canParse(configured)) return configured;
  const url = new URL(configured);
  if (!url.hostname.endsWith('.pooler.supabase.com')) return configured;
  url.port = '6543';
  // Prisma's prepared statements cannot outlive a shared connection.
  url.searchParams.set('pgbouncer', 'true');
  if (!url.searchParams.has('connection_limit')) url.searchParams.set('connection_limit', '5');
  return url.toString();
}

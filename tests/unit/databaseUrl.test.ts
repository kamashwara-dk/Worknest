import { pooledDatabaseUrl } from '@/lib/databaseUrl';

const host = 'aws-1-ap-northeast-2.pooler.supabase.com';

test('a session-mode address is moved to the shared port, keeping the login', () => {
  const url = new URL(pooledDatabaseUrl(`postgresql://postgres.ref:p%40ss%2Fw@${host}:5432/postgres`)!);
  expect(url.port).toBe('6543');
  expect(url.password).toBe('p%40ss%2Fw');
  expect(url.username).toBe('postgres.ref');
  expect(url.pathname).toBe('/postgres');
  expect(Object.fromEntries(url.searchParams)).toEqual({ pgbouncer: 'true', connection_limit: '5' });
});

test('a chosen connection limit is kept', () => {
  const url = pooledDatabaseUrl(`postgresql://u:p@${host}:6543/postgres?pgbouncer=true&connection_limit=1`)!;
  expect(new URL(url).searchParams.get('connection_limit')).toBe('1');
});

test('other databases, and a missing address, are left alone', () => {
  const local = 'postgresql://u:p@localhost:5432/worknest';
  expect(pooledDatabaseUrl(local)).toBe(local);
  expect(pooledDatabaseUrl(undefined)).toBeUndefined();
});

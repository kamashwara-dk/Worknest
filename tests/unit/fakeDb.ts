/* eslint-disable @typescript-eslint/no-explicit-any */
type Row = Record<string, any>;

const isPlain = (v: unknown): v is Row =>
  typeof v === 'object' && v !== null && !(v instanceof Date) && !Array.isArray(v);
const comparable = (v: any) => (v instanceof Date ? v.getTime() : v);

const RELATIONS: Record<string, string> = {
  workspace: 'workspace', user: 'user', channel: 'channel', conversation: 'conversation',
  author: 'user', assignee: 'user', creator: 'user', sender: 'user', memberOne: 'user',
  memberTwo: 'user', invitedBy: 'user', createdBy: 'user',
};

/**
 * Just enough of Prisma to run the real routers against in-memory tables. An operator it
 * does not know throws, so a test can never pass because a filter was silently ignored.
 */
export function createFakeDb(seed: Record<string, Row[]>) {
  const tables: Record<string, Row[]> = {};
  for (const [name, rows] of Object.entries(seed)) tables[name] = rows.map((r) => ({ ...r }));
  const table = (name: string) => (tables[name] ??= []);
  let nextId = 1;

  const relation = (row: Row, key: string): Row | null | undefined => {
    const target = RELATIONS[key];
    return target ? table(target).find((r) => r.id === row[`${key}Id`]) ?? null : undefined;
  };

  const compare = (have: any, op: string, want: any, insensitive: boolean): boolean => {
    const lower = (v: any) => (insensitive ? String(v ?? '').toLowerCase() : v);
    switch (op) {
      case 'mode': return true;
      case 'equals': return lower(have) === lower(want);
      case 'contains': return lower(String(have ?? '')).includes(lower(want));
      case 'not': return have !== want;
      case 'in': return want.includes(have);
      case 'gte': return have != null && comparable(have) >= comparable(want);
      case 'lte': return have != null && comparable(have) <= comparable(want);
      case 'gt': return have != null && comparable(have) > comparable(want);
      case 'lt': return have != null && comparable(have) < comparable(want);
      default: throw new Error(`fakeDb does not support "${op}"`);
    }
  };

  const matches = (row: Row, where: Row = {}): boolean =>
    Object.entries(where).every(([key, want]) => {
      if (want === undefined) return true;
      if (key === 'OR') return want.some((w: Row) => matches(row, w));
      if (key === 'AND') return [want].flat().every((w: Row) => matches(row, w));
      if (!isPlain(want)) return comparable(row[key] ?? null) === comparable(want);

      const related = relation(row, key);
      if (related !== undefined) return related !== null && matches(related, want);
      // Compound unique key, such as userId_workspaceId.
      if (!(key in row) && Object.keys(want).every((k) => key.split('_').includes(k))) return matches(row, want);
      return Object.entries(want).every(([op, x]) => compare(row[key], op, x, want.mode === 'insensitive'));
    });

  const project = (row: Row, { select, include }: Row = {}): Row => {
    const nested = (key: string, spec: any) => {
      const related = relation(row, key);
      return related ? project(related, isPlain(spec) ? spec : {}) : related;
    };
    if (select) {
      return Object.fromEntries(
        Object.entries(select).filter(([, v]) => v).map(([k, v]) => [k, k in RELATIONS ? nested(k, v) : row[k]])
      );
    }
    const extra = Object.entries(include ?? {}).filter(([k]) => k in RELATIONS).map(([k, v]) => [k, nested(k, v)]);
    return { ...row, ...Object.fromEntries(extra) };
  };

  const write = (row: Row, data: Row) => {
    for (const [k, v] of Object.entries(data)) {
      if (v !== undefined) row[k] = isPlain(v) && 'increment' in v ? (row[k] ?? 0) + v.increment : v;
    }
  };

  const model = (name: string) => {
    const find = (args: Row) => table(name).find((r) => matches(r, args.where));
    const existing = (args: Row) => {
      const row = find(args);
      if (!row) throw new Error(`No ${name} found`);
      return row;
    };
    const one = async (args: Row) => {
      const row = find(args);
      return row ? project(row, args) : null;
    };
    const create = async (args: Row) => {
      const row: Row = { id: `${name}-${nextId++}`, createdAt: new Date(), updatedAt: new Date() };
      write(row, args.data);
      table(name).push(row);
      return project(row, args);
    };
    const update = async (args: Row) => {
      const row = existing(args);
      write(row, args.data);
      return project(row, args);
    };
    return {
      findUnique: one,
      findFirst: one,
      findMany: async (args: Row = {}) =>
        table(name).filter((r) => matches(r, args.where)).slice(0, args.take).map((r) => project(r, args)),
      count: async (args: Row = {}) => table(name).filter((r) => matches(r, args.where)).length,
      create,
      update,
      createMany: async ({ data }: Row) => {
        for (const d of data) await create({ data: d });
        return { count: data.length };
      },
      updateMany: async ({ where, data }: Row) => {
        const rows = table(name).filter((r) => matches(r, where));
        rows.forEach((r) => write(r, data));
        return { count: rows.length };
      },
      upsert: async (args: Row) =>
        find(args) ? update({ ...args, data: args.update }) : create({ ...args, data: args.create }),
      delete: async (args: Row) => {
        const row = existing(args);
        table(name).splice(table(name).indexOf(row), 1);
        return row;
      },
    };
  };

  const models: Record<string, ReturnType<typeof model>> = {};
  const db: any = new Proxy({}, {
    get: (_target, key: string) =>
      key === '$transaction'
        ? (work: any) => (Array.isArray(work) ? Promise.all(work) : work(db))
        : (models[key] ??= model(key)),
  });
  return { db, table };
}

/** Utilidades compartidas para pruebas unitarias de server actions. */

export function formOf(fields: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [key, value] of Object.entries(fields)) fd.set(key, value);
  return fd;
}

export function createMockActionDb(existing: unknown = { id: 1 }) {
  const inserts: unknown[] = [];
  const updates: unknown[] = [];
  const db = {
    select: () => ({
      from: () => ({
        where: () => ({
          limit: async () => (existing ? [existing] : []),
        }),
      }),
    }),
    insert: () => ({
      values: async (value: unknown) => {
        inserts.push(value);
      },
    }),
    update: () => ({
      set: (value: unknown) => ({
        where: async () => {
          updates.push(value);
        },
      }),
    }),
  };
  return { db, inserts, updates };
}

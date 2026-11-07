import type { NodePgDatabase } from "drizzle-orm/node-postgres";
import type * as schema from "./schema";

/** Tipo del handle Drizzle; separado para romper el ciclo index ↔ seed. */
export type Db = NodePgDatabase<typeof schema>;

import {
  bigint,
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";

/**
 * Esquema de la base de datos (PostgreSQL/Supabase + Drizzle ORM).
 * El contenido del sitio es administrable desde /admin.
 */

export const users = pgTable("users", {
  id: serial("id").primaryKey(),
  email: text("email").notNull().unique(),
  name: text("name").notNull(),
  passwordHash: text("password_hash").notNull(),
  role: text("role").notNull().default("ADMIN"),
  /** Revocación de sesiones: se incrementa al cambiar la contraseña. */
  sessionEpoch: integer("session_epoch").notNull().default(0),
  createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
});

export const settings = pgTable("settings", {
  id: integer("id").primaryKey(), // fila única: id = 1
  name: text("name").notNull(),
  title: text("title").notNull(),
  tagline: text("tagline").notNull(),
  location: text("location").notNull(),
  email: text("email").notNull(),
  linkedin: text("linkedin").notNull(),
  github: text("github").notNull(),
  availability: text("availability").notNull(),
  aboutHeading: text("about_heading").notNull(),
  aboutP1: text("about_p1").notNull(),
  aboutP2: text("about_p2").notNull(),
  aboutP3: text("about_p3").notNull(),
  updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
});

export const projects = pgTable(
  "projects",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull().default(""),
    title: text("title").notNull(),
    category: text("category").notNull(),
    year: text("year").notNull(),
    summary: text("summary").notNull(),
    outcome: text("outcome").notNull().default(""),
    problem: text("problem").notNull().default(""),
    features: jsonb("features").$type<string[]>().notNull().default([]),
    demoUrl: text("demo_url").notNull().default(""),
    repoUrl: text("repo_url").notNull().default(""),
    developmentStatus: text("development_status").notNull().default("completado"),
    tags: jsonb("tags").$type<string[]>().notNull(),
    featured: boolean("featured").notNull().default(false),
    /** "draft" | "published": solo los publicados aparecen en el sitio. */
    status: text("status").notNull().default("published"),
    /** Publicación programada; null = visible de inmediato (si status es published). */
    publishAt: timestamp("publish_at", { mode: "date", withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    /** Borrado suave: null = activo; con fecha vive en la papelera. */
    deletedAt: timestamp("deleted_at", { mode: "date", withTimezone: true }),
  },
  (table) => [index("projects_slug_idx").on(table.slug)],
);

export const experience = pgTable("experience", {
  id: serial("id").primaryKey(),
  period: text("period").notNull(),
  role: text("role").notNull(),
  company: text("company").notNull(),
  highlights: jsonb("highlights").$type<string[]>().notNull(),
  responsibilities: jsonb("responsibilities").$type<string[]>().notNull().default([]),
  achievements: jsonb("achievements").$type<string[]>().notNull().default([]),
  skillsUsed: jsonb("skills_used").$type<string[]>().notNull().default([]),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Borrado suave: null = activo; con fecha vive en la papelera. */
  deletedAt: timestamp("deleted_at", { mode: "date", withTimezone: true }),
});

export const education = pgTable("education", {
  id: serial("id").primaryKey(),
  period: text("period").notNull(),
  degree: text("degree").notNull(),
  school: text("school").notNull(),
  note: text("note").notNull().default(""),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Borrado suave: null = activo; con fecha vive en la papelera. */
  deletedAt: timestamp("deleted_at", { mode: "date", withTimezone: true }),
});

export const certifications = pgTable("certifications", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Borrado suave: null = activo; con fecha vive en la papelera. */
  deletedAt: timestamp("deleted_at", { mode: "date", withTimezone: true }),
});

export const skills = pgTable("skills", {
  id: serial("id").primaryKey(),
  kind: text("kind").notNull(), // "software" | "area"
  name: text("name").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Borrado suave: null = activo; con fecha vive en la papelera. */
  deletedAt: timestamp("deleted_at", { mode: "date", withTimezone: true }),
});

export const languages = pgTable("languages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  level: text("level").notNull(),
  sortOrder: integer("sort_order").notNull().default(0),
  /** Borrado suave: null = activo; con fecha vive en la papelera. */
  deletedAt: timestamp("deleted_at", { mode: "date", withTimezone: true }),
});

export const messages = pgTable("messages", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull(),
  body: text("body").notNull(),
  read: boolean("read").notNull().default(false),
  createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
});

/** Ventanas de rate limiting compartidas entre instancias serverless. */
export const rateLimits = pgTable(
  "rate_limits",
  {
    key: text("key").primaryKey(),
    windowStart: bigint("window_start", { mode: "number" }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (table) => [index("rate_limits_window_idx").on(table.windowStart)],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: serial("id").primaryKey(),
    userEmail: text("user_email").notNull(),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    detail: text("detail").notNull().default(""),
    /** Clave máquina estable del evento (auth.login_failure, content.update, …). */
    event: text("event").notNull().default(""),
    /** HMAC de la IP (nunca la IP en claro). */
    ipHash: text("ip_hash").notNull().default(""),
    userAgent: text("user_agent").notNull().default(""),
    /** JSON {before, after} acotado; nunca contraseñas ni tokens. */
    diff: text("diff").notNull().default(""),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    index("audit_created_idx").on(table.createdAt),
    index("audit_action_idx").on(table.action, table.createdAt),
  ],
);

/** Eventos anónimos: no se guardan IP, URL completa, mensajes ni datos de formularios. */
export const analyticsEvents = pgTable(
  "analytics_events",
  {
    id: text("id").primaryKey(),
    visitorId: text("visitor_id").notNull(),
    sessionId: text("session_id").notNull(),
    pageId: text("page_id").notNull(),
    name: text("name").notNull(),
    path: text("path").notNull(),
    label: text("label").notNull().default(""),
    source: text("source").notNull().default("Directo"),
    campaign: text("campaign").notNull().default(""),
    device: text("device").notNull(),
    browser: text("browser").notNull(),
    country: text("country").notNull().default("Desconocido"),
    value: doublePrecision("value").notNull().default(0),
    activeSeconds: integer("active_seconds").notNull().default(0),
    scrollDepth: integer("scroll_depth").notNull().default(0),
    createdAt: bigint("created_at", { mode: "number" }).notNull(),
    updatedAt: bigint("updated_at", { mode: "number" }).notNull(),
  },
  (table) => [
    index("analytics_created_idx").on(table.createdAt),
    index("analytics_session_idx").on(table.sessionId, table.createdAt),
    index("analytics_name_idx").on(table.name, table.createdAt),
  ],
);

/** Cursos vendibles: ficha de venta (`landing_md`) y lector de lecciones. */
export const courses = pgTable(
  "courses",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    summary: text("summary").notNull(),
    /** Ficha de venta en Markdown que se renderiza en la página pública. */
    landingMd: text("landing_md").notNull(),
    /** Precio en pesos chilenos, sin decimales. */
    priceClp: integer("price_clp").notNull(),
    /** "draft" | "published": solo los publicados se venden. */
    status: text("status").notNull().default("draft"),
    /** Publicación programada; null = visible de inmediato (si status es published). */
    publishAt: timestamp("publish_at", { mode: "date", withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    /** Borrado suave: null = activo; con fecha vive en la papelera. */
    deletedAt: timestamp("deleted_at", { mode: "date", withTimezone: true }),
  },
  (table) => [uniqueIndex("courses_slug_idx").on(table.slug)],
);

/** Lecciones de un curso: capítulos ordenables del lector (FK real; borrado en cascada con el curso). */
export const lessons = pgTable(
  "lessons",
  {
    id: serial("id").primaryKey(),
    courseId: integer("course_id")
      .notNull()
      .references(() => courses.id, { onDelete: "cascade" }),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    /** Contenido de la lección en Markdown (con fórmulas KaTeX). */
    contentMd: text("content_md").notNull(),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    /** Borrado suave: null = activo; con fecha vive en la papelera. */
    deletedAt: timestamp("deleted_at", { mode: "date", withTimezone: true }),
  },
  (table) => [index("lessons_course_idx").on(table.courseId)],
);

/** Plantillas descargables vendibles por separado (planillas, hojas de cálculo). */
export const templates = pgTable(
  "templates",
  {
    id: serial("id").primaryKey(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    /** Descripción en Markdown que se muestra en el catálogo. */
    descriptionMd: text("description_md").notNull(),
    /** Precio en pesos chilenos, sin decimales. */
    priceClp: integer("price_clp").notNull(),
    /** Ruta relativa a la carpeta privada de plantillas (fuera de `public/`). */
    fileName: text("file_name").notNull(),
    /** "draft" | "published": solo las publicadas se venden. */
    status: text("status").notNull().default("draft"),
    /** Publicación programada; null = visible de inmediato (si status es published). */
    publishAt: timestamp("publish_at", { mode: "date", withTimezone: true }),
    sortOrder: integer("sort_order").notNull().default(0),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    /** Borrado suave: null = activo; con fecha vive en la papelera. */
    deletedAt: timestamp("deleted_at", { mode: "date", withTimezone: true }),
  },
  (table) => [uniqueIndex("templates_slug_idx").on(table.slug)],
);

/** Compra de un carrito: la pasarela confirma y el panel la opera. */
export const purchases = pgTable(
  "purchases",
  {
    id: serial("id").primaryKey(),
    /** SHA-256 del token público que viaja en la URL de retorno. */
    publicTokenHash: text("public_token_hash").notNull(),
    buyerName: text("buyer_name").notNull(),
    buyerEmail: text("buyer_email").notNull(),
    /** Monto total en CLP, calculado siempre desde la base de datos. */
    amountClp: integer("amount_clp").notNull(),
    /** pending | approved | rejected | cancelled | refunded */
    status: text("status").notNull().default("pending"),
    /** mp | manual */
    source: text("source").notNull().default("mp"),
    mpPreferenceId: text("mp_preference_id"),
    mpPaymentId: text("mp_payment_id"),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("purchases_public_token_idx").on(table.publicTokenHash),
    uniqueIndex("purchases_mp_payment_idx").on(table.mpPaymentId),
    index("purchases_status_idx").on(table.status, table.createdAt),
  ],
);

/** Productos congelados de una compra (título y precio al momento de pagar). */
export const purchaseItems = pgTable(
  "purchase_items",
  {
    id: serial("id").primaryKey(),
    purchaseId: integer("purchase_id")
      .notNull()
      .references(() => purchases.id, { onDelete: "cascade" }),
    /** course | template */
    productType: text("product_type").notNull(),
    productId: integer("product_id").notNull(),
    slug: text("slug").notNull(),
    title: text("title").notNull(),
    unitPriceClp: integer("unit_price_clp").notNull(),
  },
  (table) => [index("purchase_items_purchase_idx").on(table.purchaseId)],
);

/** Bitácora de webhooks de la pasarela: diagnóstico y reintentos. */
export const paymentEvents = pgTable(
  "payment_events",
  {
    id: serial("id").primaryKey(),
    mpPaymentId: text("mp_payment_id"),
    topic: text("topic").notNull(),
    payload: jsonb("payload").notNull(),
    signatureValid: boolean("signature_valid").notNull().default(false),
    processed: boolean("processed").notNull().default(false),
    error: text("error"),
    receivedAt: timestamp("received_at", { mode: "date", withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [index("payment_events_payment_idx").on(table.mpPaymentId)],
);

/** Fragmentos citables para el asistente IA (RAG). Sin datos sensibles: es el contenido público del sitio. */
export const assistantChunks = pgTable(
  "assistant_chunks",
  {
    id: serial("id").primaryKey(),
    kind: text("kind").notNull(),
    /** Ruta pública para citar, p. ej. /proyectos#mojabilidad. */
    locator: text("locator").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    /** Embedding como double precision[] (sin extensión vector; cosine exacto en app, pocas filas). */
    embedding: doublePrecision("embedding").array().notNull(),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("assistant_chunks_kind_locator_title_idx").on(
      table.kind,
      table.locator,
      table.title,
    ),
  ],
);

/** Sugerencias editoriales/SEO generadas por IA para el panel admin.
 * Nada aquí toca producción hasta que un humano las aplica (`applySuggestion`):
 * la tabla guarda siempre el valor actual y el propuesto para revisión
 * previa a la publicación. Sin datos personales ni secretos. */
export const aiSuggestions = pgTable(
  "ai_suggestions",
  {
    id: serial("id").primaryKey(),
    /** "seo" | "copy" | "structure" | "quality" (validado en la app). */
    kind: text("kind").notNull(),
    /** Tabla objetivo: settings, projects, courses, templates, experience,
     * education, certifications, skills, languages. */
    target: text("target").notNull(),
    /** id de la fila objetivo; settings usa 1. */
    targetId: integer("target_id").notNull().default(1),
    /** Campo (columna) a mejorar; validado contra whitelist en la app. */
    field: text("field").notNull(),
    /** Título corto legible de la propuesta. */
    title: text("title").notNull(),
    /** Por qué sirve la mejora (racional). */
    rationale: text("rationale").notNull(),
    /** Valor actual (truncado) para detectar derivas antes de aplicar. */
    currentValue: text("current_value").notNull(),
    /** Valor propuesto, listo para publicar. */
    suggestedValue: text("suggested_value").notNull(),
    /** "pending" | "applied" | "rejected" | "stale". */
    status: text("status").notNull().default("pending"),
    resolvedAt: timestamp("resolved_at", { mode: "date", withTimezone: true }),
    /** Email del admin que aplicó/descartó; vacío en pending. */
    resolvedBy: text("resolved_by").notNull().default(""),
    createdAt: timestamp("created_at", { mode: "date", withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [index("ai_suggestions_status_idx").on(table.status, table.createdAt)],
);

// El snapshot de Drizzle también debe reflejar el RLS aplicado por la migración.
for (const table of [
  users,
  settings,
  projects,
  experience,
  education,
  certifications,
  skills,
  languages,
  messages,
  rateLimits,
  auditLog,
  analyticsEvents,
  courses,
  lessons,
  templates,
  assistantChunks,
  aiSuggestions,
]) {
  table.enableRLS();
}

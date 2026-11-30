import { z } from "zod";
import { CART_LIMIT, PRODUCT_TYPES } from "@/lib/cart";

/**
 * Esquemas de validación de entrada (Zod 4).
 * Se usan en las server actions expuestas al público.
 */

/** Ítem que el navegador envía al checkout: solo tipo e id, nunca precios. */
export const checkoutItemSchema = z.object({
  type: z.enum(PRODUCT_TYPES),
  id: z.number().int().positive(),
});

export const loginSchema = z.object({
  email: z.email("Ingresa un correo válido.").transform((value) => value.trim().toLowerCase()),
  password: z.string().min(1, "Ingresa tu contraseña."),
});

export const contactSchema = z.object({
  name: z.string().trim().min(1, "Ingresa tu nombre.").max(120),
  email: z.email("Ingresa un correo válido."),
  body: z
    .string()
    .trim()
    .min(10, "El mensaje debe tener al menos 10 caracteres.")
    .max(5000, "El mensaje es demasiado largo."),
});

export const checkoutSchema = z.object({
  buyerName: z.string().trim().min(2, "Ingresa tu nombre.").max(80),
  buyerEmail: z.email("Ingresa un correo válido.").transform((value) => value.trim().toLowerCase()),
  items: z
    .array(checkoutItemSchema)
    .min(1, "El carrito está vacío.")
    .max(CART_LIMIT, "El carrito tiene demasiados productos."),
});

export const purchaseIdSchema = z.coerce
  .number()
  .int("Identificador inválido.")
  .positive("Identificador inválido.")
  .max(2_147_483_647, "Identificador inválido.");

export type LoginInput = z.infer<typeof loginSchema>;
export type ContactInput = z.infer<typeof contactSchema>;
export type CheckoutInput = z.infer<typeof checkoutSchema>;

// ── Esquemas para las acciones de administración del panel ──────────────────

const nonEmptyString = (campo: string) =>
  z.string().trim().min(1, `El campo ${campo} es obligatorio.`);

const sortable = z.number().int().min(0).max(10000).default(0);

/**
 * Fecha de publicación programada. Acepta Date (formulario ya convertido
 * desde hora chilena) o ISO (diff de auditoría al restaurar); vacío = null.
 */
const publishAtSchema = z
  .union([z.date(), z.string()])
  .nullable()
  .optional()
  .transform((value) => {
    if (!value) return null;
    const date = value instanceof Date ? value : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  });

export const projectSchema = z.object({
  title: nonEmptyString("título").max(200),
  slug: z.string().trim().max(200).default(""),
  category: nonEmptyString("categoría").max(200),
  year: z.string().trim().min(1, "El año es obligatorio.").max(20),
  summary: nonEmptyString("resumen").max(2000),
  outcome: z.string().trim().max(400).default(""),
  problem: z.string().trim().max(4000).default(""),
  features: z
    .array(z.string().trim().nonempty("La funcionalidad no puede estar vacía."))
    .max(50, "Máximo 50 funcionalidades.")
    .default([]),
  demoUrl: z.string().trim().max(1000).default(""),
  repoUrl: z.string().trim().max(1000).default(""),
  developmentStatus: z
    .enum(["completado", "mvp", "en_desarrollo", "prototipo"])
    .default("completado"),
  tags: z
    .array(z.string().trim().nonempty("La etiqueta no puede estar vacía."))
    .max(50, "Máximo 50 etiquetas.")
    .default([]),
  featured: z.boolean().default(false),
  status: z.enum(["draft", "published"]).default("published"),
  publishAt: publishAtSchema,
  sortOrder: sortable,
});

export const experienceSchema = z.object({
  period: nonEmptyString("periodo").max(100),
  role: nonEmptyString("rol").max(200),
  company: nonEmptyString("empresa").max(200),
  highlights: z.array(z.string().trim().nonempty("El destacado no puede estar vacío.")).default([]),
  responsibilities: z.array(z.string().trim()).default([]),
  achievements: z.array(z.string().trim()).default([]),
  skillsUsed: z.array(z.string().trim()).default([]),
  sortOrder: sortable,
});

export const educationSchema = z.object({
  period: nonEmptyString("periodo").max(100),
  degree: nonEmptyString("título").max(200),
  school: nonEmptyString("institución").max(200),
  note: z.string().trim().max(1000).default(""),
  sortOrder: sortable,
});

export const certificationSchema = z.object({
  name: nonEmptyString("certificación").max(200),
  sortOrder: sortable,
});

export const languageSchema = z.object({
  name: nonEmptyString("idioma").max(200),
  level: nonEmptyString("nivel").max(100),
  sortOrder: sortable,
});

export const skillSchema = z.object({
  kind: z.enum(["area", "software"]),
  name: nonEmptyString("habilidad").max(200),
  sortOrder: sortable,
});

export const settingsSchema = z.object({
  name: nonEmptyString("nombre").max(200),
  title: nonEmptyString("título").max(200),
  tagline: nonEmptyString("eslogan").max(500),
  location: nonEmptyString("ubicación").max(200),
  email: z.string().email("Ingresa un correo válido.").min(1),
  linkedin: nonEmptyString("LinkedIn").max(300),
  github: nonEmptyString("GitHub").max(300),
  availability: nonEmptyString("disponibilidad").max(200),
  aboutHeading: nonEmptyString("título de 'sobre mí'").max(200),
  aboutP1: nonEmptyString("párrafo 1").max(2000),
  aboutP2: nonEmptyString("párrafo 2").max(2000),
  aboutP3: nonEmptyString("párrafo 3").max(2000),
});

export const changePasswordSchema = z.object({
  current: z.string().min(1, "Ingresa tu contraseña actual."),
  next: z.string().min(8, "La contraseña nueva debe tener al menos 8 caracteres."),
});

export const messageIdSchema = z.coerce
  .number()
  .int("Identificador inválido.")
  .positive("Identificador inválido.")
  .max(2_147_483_647, "Identificador inválido.");

// ── Esquemas para cursos, lecciones y plantillas ────────────────────────────

const slugSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "El slug solo admite minúsculas, números y guiones.")
  .max(120, "El slug es demasiado largo (máximo 120 caracteres).");

const priceClp = z
  .number()
  .int("El precio debe ser un número entero.")
  .min(0, "El precio no puede ser negativo.")
  .max(100000000, "El precio es demasiado alto.");

export const courseSchema = z.object({
  slug: slugSchema,
  title: nonEmptyString("título").max(200),
  summary: nonEmptyString("resumen").max(2000),
  landingMd: nonEmptyString("ficha de venta").max(20000),
  priceClp,
  status: z.enum(["draft", "published"]).default("draft"),
  publishAt: publishAtSchema,
  sortOrder: sortable,
});

export const lessonSchema = z.object({
  slug: slugSchema,
  title: nonEmptyString("título").max(200),
  contentMd: nonEmptyString("contenido").max(200000),
  sortOrder: sortable,
});

export const templateSchema = z.object({
  slug: slugSchema,
  title: nonEmptyString("título").max(200),
  descriptionMd: nonEmptyString("descripción").max(5000),
  priceClp,
  fileName: nonEmptyString("archivo").max(200),
  status: z.enum(["draft", "published"]).default("draft"),
  publishAt: publishAtSchema,
  sortOrder: sortable,
});

export const manualPurchaseSchema = z.object({
  buyerName: nonEmptyString("nombre del comprador").max(120),
  buyerEmail: z.string().trim().email("Correo inválido.").max(200),
  productType: z.enum(["course", "template"]),
  productId: z.coerce.number().int().positive(),
  customAmountClp: z
    .string()
    .trim()
    .optional()
    .transform((raw) => (raw === undefined || raw === "" ? undefined : Number(raw)))
    .refine(
      (n) => n === undefined || (Number.isInteger(n) && n >= 0 && n <= 10_000_000),
      "El monto debe ser un entero entre 0 y 10.000.000 CLP.",
    ),
});

export const updatePurchaseStatusSchema = z.object({
  id: z.coerce.number().int().positive(),
  status: z.enum(["approved", "pending", "rejected", "cancelled", "refunded"]),
});

export type ProjectInput = z.infer<typeof projectSchema>;
export type ExperienceInput = z.infer<typeof experienceSchema>;
export type EducationInput = z.infer<typeof educationSchema>;
export type CertificationInput = z.infer<typeof certificationSchema>;
export type LanguageInput = z.infer<typeof languageSchema>;
export type SkillInput = z.infer<typeof skillSchema>;
export type SettingsInput = z.infer<typeof settingsSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
export type CourseInput = z.infer<typeof courseSchema>;
export type LessonInput = z.infer<typeof lessonSchema>;
export type TemplateInput = z.infer<typeof templateSchema>;
export type ManualPurchaseInput = z.infer<typeof manualPurchaseSchema>;
export type UpdatePurchaseStatusInput = z.infer<typeof updatePurchaseStatusSchema>;

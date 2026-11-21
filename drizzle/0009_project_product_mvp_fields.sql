ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "slug" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "problem" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "features" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "demo_url" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "repo_url" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN IF NOT EXISTS "development_status" text DEFAULT 'completado' NOT NULL;--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "projects_slug_idx" ON "projects" ("slug");--> statement-breakpoint

ALTER TABLE "experience" ADD COLUMN IF NOT EXISTS "responsibilities" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "experience" ADD COLUMN IF NOT EXISTS "achievements" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "experience" ADD COLUMN IF NOT EXISTS "skills_used" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint

-- Inicializar slugs para los proyectos existentes
UPDATE "projects" SET "slug" = 'mojabilidad-infiltracion-minerales-oxidados' WHERE "title" = 'Mojabilidad e infiltración en minerales oxidados' AND ("slug" = '' OR "slug" IS NULL);--> statement-breakpoint
UPDATE "projects" SET "slug" = 'minihidrociclones-en-serie' WHERE "title" = 'Minihidrociclones en serie: geometría y separación' AND ("slug" = '' OR "slug" IS NULL);--> statement-breakpoint
UPDATE "projects" SET "slug" = 'software-integracion-herramientas-ia' WHERE "title" = 'Software e integración de herramientas con IA' AND ("slug" = '' OR "slug" IS NULL);--> statement-breakpoint
UPDATE "projects" SET "slug" = 'remocion-caolinita-ultrafina-cfd' WHERE "title" = 'Modelación CFD para remoción de caolinita ultrafina' AND ("slug" = '' OR "slug" IS NULL);--> statement-breakpoint
UPDATE "projects" SET "slug" = 'proyecto-' || "id" WHERE "slug" = '' OR "slug" IS NULL;--> statement-breakpoint

-- Asignar problemas y detalles a proyectos base
UPDATE "projects" SET 
  "problem" = 'La falta de comprensión de la mojabilidad y el aire atrapado en minerales oxidados dificulta predecir la eficiencia de lixiviación en pilas.',
  "features" = '["Protocolo experimental con gota sésil y goniometría", "Caracterización mineralógica por FRX, DRX y BET", "Modelamiento bifásico 2D en OpenFOAM de capilaridad"]'::jsonb,
  "development_status" = 'completado'
WHERE "slug" = 'mojabilidad-infiltracion-minerales-oxidados';--> statement-breakpoint

UPDATE "projects" SET 
  "problem" = 'Optimizar la separación de partículas ultrafinas requiere comparar sistemáticamente la influencia geométrica del vortex finder y apex sin incurrir en costos de prototipado físico.',
  "features" = '["12 geometrías modeladas bajo criterios idénticos de convergencia", "Evaluación de corte de separación d50 y recirculación", "Análisis paramétrico de velocidad axial y tangencial"]'::jsonb,
  "development_status" = 'completado'
WHERE "slug" = 'minihidrociclones-en-serie';--> statement-breakpoint

UPDATE "projects" SET 
  "problem" = 'Conectar modelos de lenguaje con herramientas de ingeniería y bases de datos locales requiere protocolos abiertos, tipado estricto y ejecución modular.',
  "features" = '["Servidores Model Context Protocol (MCP) en TypeScript y Python", "Integración con asistentes inteligentes y APIs de ingeniería", "Documentación reproducible y contratos de datos seguros"]'::jsonb,
  "development_status" = 'mvp',
  "repo_url" = 'https://github.com/PablesStayla'
WHERE "slug" = 'software-integracion-herramientas-ia';--> statement-breakpoint

-- Inicializar responsabilidades, logros y herramientas para experiencia existente
UPDATE "experience" SET
  "responsibilities" = '["Arquitectura e implementación de soluciones web con Next.js, React y TypeScript", "Diseño de integraciones con LLMs y protocolos de contexto", "Mantenimiento de bases de datos PostgreSQL con Drizzle ORM"]'::jsonb,
  "achievements" = '["Despliegue de plataforma personal y panel administrativo en producción", "Implementación de RAG local y servidores MCP para ingeniería"]'::jsonb,
  "skills_used" = '["TypeScript", "Next.js", "Python", "PostgreSQL", "Drizzle ORM", "Tailwind CSS", "MCP"]'::jsonb
WHERE "company" LIKE '%Servicios profesionales%';--> statement-breakpoint

UPDATE "experience" SET
  "responsibilities" = '["Modelamiento de la hidrodinámica y separación en hidrociclones", "Generación de mallas estructuradas y definición de condiciones de borde", "Evaluación de convergencia y sensibilidad paramétrica"]'::jsonb,
  "achievements" = '["Ejecución de 12 simulaciones CFD completas en ANSYS Fluent", "Documentación técnica de geometrías de vortex finder y apex para el equipo de investigación"]'::jsonb,
  "skills_used" = '["ANSYS Fluent", "CFD", "Análisis paramétrico", "Dinámica de fluidos"]'::jsonb
WHERE "company" LIKE '%FONDECYT%';--> statement-breakpoint

UPDATE "experience" SET
  "responsibilities" = '["Diseño y ejecución de ensayos de mojabilidad en minerales de cobre", "Operación de equipos de caracterización mineralógica", "Construcción de geometrías y mallas en OpenFOAM"]'::jsonb,
  "achievements" = '["Desarrollo de protocolo experimental reproducible", "8 simulaciones CFD 2D validadas contra curvas de infiltración física", "Titulación con Distinción Máxima"]'::jsonb,
  "skills_used" = '["OpenFOAM", "FRX / DRX / BET", "Goniometría", "Procesamiento de imágenes", "Hidrometalurgia"]'::jsonb
WHERE "company" LIKE '%CODELCO%';--> statement-breakpoint

UPDATE "experience" SET
  "responsibilities" = '["Instrucción de software técnico a 46 alumnos de pregrado", "Diseño de guías prácticas y resolución de consultas", "Evaluación de informes de laboratorio y modelamiento"]'::jsonb,
  "achievements" = '["46 estudiantes capacitados en software especializado", "Apoyo en 5 asignaturas consecutivas del plan de estudios"]'::jsonb,
  "skills_used" = '["MATLAB", "Octave", "HSC Chemistry", "Excel / VBA"]'::jsonb
WHERE "company" LIKE '%Departamento de Ingeniería Metalúrgica%';

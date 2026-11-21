ALTER TABLE "projects" ADD COLUMN "outcome" text DEFAULT '' NOT NULL;--> statement-breakpoint
UPDATE "projects" SET "outcome" = '8 simulaciones CFD 2D sobre un protocolo experimental reproducible para separar capilaridad y aire atrapado.' WHERE "title" = 'Mojabilidad e infiltración en minerales oxidados';--> statement-breakpoint
UPDATE "projects" SET "outcome" = '12 geometrías comparadas bajo un mismo criterio de convergencia para dimensionar vortex finder y apex.' WHERE "title" = 'Minihidrociclones en serie: geometría y separación';--> statement-breakpoint
UPDATE "projects" SET "outcome" = 'Servidores MCP modulares y documentados, listos para conectar servicios externos.' WHERE "title" = 'Software e integración de herramientas con IA';

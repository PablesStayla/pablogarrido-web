/** Formato y construcción de métricas de la página de analítica del panel. */
import type { getAnalyticsReport } from "@/lib/analytics/report";

export const number = (value: number) =>
  new Intl.NumberFormat("es-CL", { maximumFractionDigits: 1 }).format(value);
export const actionNames: Record<string, string> = {
  cv_download: "Descargas del CV",
  email_click: "Clics en correo",
  contact_success: "Formularios enviados",
  lab_interaction: "Interacciones con el laboratorio",
  outbound_click: "Clics en perfiles externos",
};
export const sectionNames: Record<string, string> = {
  "sobre-mi": "Perfil profesional",
  especialidades: "Enfoque técnico",
  proyectos: "Proyectos",
  trayectoria: "Trayectoria",
  laboratorio: "Laboratorio",
  contacto: "Contacto",
  procesos: "Procesos",
  simulacion: "Simulación CFD",
  datos: "Datos e IA",
  aprendizaje: "Aprendizaje",
  about: "Perfil (EN)",
  projects: "Proyectos (EN)",
  flotacion: "Cinética de flotación",
  balance: "Balance de masa",
  pourbaix: "Diagrama Eh-pH",
  planta: "Planta virtual",
};
export function change(current: number, previous: number) {
  if (!previous) return current ? "Sin base anterior" : "Sin actividad";
  const delta = ((current - previous) / previous) * 100;
  return `${delta > 0 ? "+" : ""}${number(delta)} % vs. período anterior`;
}

export function formatOptional(value: number | null, suffix: string): string {
  return value === null ? "—" : `${number(value)} ${suffix}`;
}

export type AnalyticsReport = Awaited<ReturnType<typeof getAnalyticsReport>>;

export function buildAnalyticsMetrics(report: AnalyticsReport) {
  const depthValue = report.current.views ? `${number(report.current.depth)} %` : "—";
  return [
    {
      title: "Visitantes estimados",
      value: number(report.current.visitors),
      detail: change(report.current.visitors, report.previous.visitors),
    },
    {
      title: "Sesiones",
      value: number(report.current.sessions),
      detail: change(report.current.sessions, report.previous.sessions),
    },
    {
      title: "Páginas vistas",
      value: number(report.current.views),
      detail: change(report.current.views, report.previous.views),
    },
    {
      title: "Activas en los últimos 5 min",
      value: number(report.live),
      detail: "Sesiones con actividad recibida; no es un contador instantáneo.",
    },
    {
      title: "Tiempo activo por página",
      value: formatOptional(report.averageSeconds, "s"),
      detail: "Tiempo visible reportado por el navegador.",
    },
    {
      title: "Scroll medio",
      value: depthValue,
      detail: "Profundidad máxima media por página.",
    },
    {
      title: "Sesiones interesadas",
      value: formatOptional(report.engagementRate, "%"),
      detail: "Más de 1 página, ≥10 s activos o ≥75 % de scroll.",
    },
    {
      title: "Conversión profesional",
      value: formatOptional(report.conversionRate, "%"),
      detail: "Sesiones con descarga de CV, clic en correo o formulario enviado.",
    },
  ];
}

export function labelSectionRow(
  label: string,
  projects: Array<{ id: number; title: string }>,
): string {
  if (label.startsWith("project-")) {
    return projects.find((project) => `project-${project.id}` === label)?.title ?? label;
  }
  return sectionNames[label] ?? label;
}

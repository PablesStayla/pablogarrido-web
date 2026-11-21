import { AnalyticsTracker } from "@/components/analytics-tracker";
import { AssistantChat } from "@/components/assistant-chat";
import { CartProvider } from "@/components/cart/cart-provider";
import { CommandPalette, type PaletteItem } from "@/components/command-palette";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { getProjects, getSettings } from "@/lib/data";
import { slugify } from "@/lib/slug";

export default async function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [settings, projects] = await Promise.all([getSettings(), getProjects()]);

  const paletteItems: PaletteItem[] = [
    { group: "Páginas", label: "Inicio", href: "/" },
    { group: "Páginas", label: "Mi historia", href: "/mi-historia" },
    { group: "Páginas", label: "CV", href: "/cv" },
    { group: "Páginas", label: "Proyectos", href: "/proyectos" },
    { group: "Páginas", label: "Laboratorio", href: "/laboratorio" },
    { group: "Páginas", label: "Minería y datos abiertos", href: "/indicadores-mineros" },
    {
      group: "Proyectos demostrables",
      label: "Caso 01 · Analítica industrial",
      href: "/casos/analitica-industrial",
    },
    {
      group: "Proyectos demostrables",
      label: "Caso 02 · Datos públicos",
      href: "/indicadores-mineros",
    },
    {
      group: "Proyectos demostrables",
      label: "Caso 03 · Cartografía minera (QGIS)",
      href: "/casos/cartografia-minera",
    },
    {
      group: "Laboratorio",
      label: "Analítica de procesos industriales",
      href: "/laboratorio#analitica",
    },
    {
      group: "Laboratorio",
      label: "Simulador de cinética de flotación",
      href: "/laboratorio#flotacion",
    },
    {
      group: "Laboratorio",
      label: "Balance de masa (dos productos)",
      href: "/laboratorio#balance",
    },
    {
      group: "Laboratorio",
      label: "Diagrama Eh-pH del cobre",
      href: "/laboratorio#pourbaix",
    },
    {
      group: "Laboratorio",
      label: "Planta en vivo (instrumentación virtual)",
      href: "/laboratorio#planta",
    },
    { group: "Secciones", label: "Sobre mí", href: "/#sobre-mi" },
    { group: "Secciones", label: "Trayectoria", href: "/#trayectoria" },
    { group: "Secciones", label: "Contacto", href: "/#contacto" },
    ...projects.map((project) => ({
      group: "Proyectos / MVPs",
      label: project.title,
      href: `/proyectos/${project.slug || slugify(project.title)}`,
    })),
  ];

  return (
    <CartProvider>
      <SiteHeader name={settings.name} />
      <CommandPalette items={paletteItems} />
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <main id="contenido">{children}</main>
      <SiteFooter settings={settings} />
      <AssistantChat email={settings.email} />
      <AnalyticsTracker
        allowLocal={process.env.ANALYTICS_ALLOW_LOCALHOST === "true"}
        disabled={process.env.ANALYTICS_DISABLED === "true"}
      />
    </CartProvider>
  );
}

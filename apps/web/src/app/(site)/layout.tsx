import { AnalyticsTracker } from "@/components/analytics-tracker";
import { AssistantChatLauncher } from "@/components/assistant-chat-launcher";
import { CartProvider } from "@/components/cart/cart-provider";
import { CommandPaletteLoader } from "@/components/command-palette-loader";
import type { PaletteItem } from "@/components/command-palette-trigger";
import { SiteFooter } from "@/components/site-footer";
import { SiteHeader } from "@/components/site-header";
import { SmoothHashScroll } from "@/components/smooth-hash-scroll";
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
    { group: "Páginas", label: "Proyectos / MVPs", href: "/proyectos" },
    { group: "Páginas", label: "CV Profesional", href: "/cv" },
    { group: "Páginas", label: "Cursos y Formación", href: "/cursos" },
    { group: "Páginas", label: "Contacto", href: "/#contacto" },
    { group: "Secciones", label: "Especialidades técnicas", href: "/#especialidades" },
    { group: "Secciones", label: "Proyectos destacados", href: "/#proyectos" },
    { group: "Secciones", label: "Sobre mí", href: "/#sobre-mi" },
    { group: "Secciones", label: "Trayectoria", href: "/#trayectoria" },
    ...projects.map((project) => ({
      group: "Proyectos / MVPs",
      label: project.title,
      href: `/proyectos/${project.slug || slugify(project.title)}`,
    })),
  ];

  return (
    <CartProvider>
      <SmoothHashScroll />
      <SiteHeader name={settings.name} />
      <CommandPaletteLoader items={paletteItems} />
      <a href="#contenido" className="skip-link">
        Saltar al contenido
      </a>
      <main id="contenido">{children}</main>
      <SiteFooter settings={settings} />
      <AssistantChatLauncher email={settings.email} />
      <AnalyticsTracker
        allowLocal={process.env.ANALYTICS_ALLOW_LOCALHOST === "true"}
        disabled={process.env.ANALYTICS_DISABLED === "true"}
      />
    </CartProvider>
  );
}

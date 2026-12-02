import { site } from "@/lib/content";
import { SITE_URL, trimMetaDescription } from "@/lib/site";

export type BreadcrumbCrumb = {
  name: string;
  path: string;
};

export type RootSeoSettings = {
  name: string;
  title: string;
  tagline: string;
  email: string;
  location: string;
  linkedin?: string;
  github?: string;
};

export type ProjectSeoInput = {
  slug: string;
  title: string;
  summary: string;
  category: string;
  year: string;
  tags: string[];
  repoUrl?: string;
  demoUrl?: string;
};

export type CourseSeoInput = {
  slug: string;
  title: string;
  summary: string;
  priceClp: number;
};

const PERSON_KNOWS_ABOUT = [
  "Ingeniería metalúrgica",
  "Procesamiento de minerales",
  "Flotación de minerales",
  "Hidrometalurgia",
  "Simulación CFD",
  "OpenFOAM",
  "ANSYS Fluent",
  "METSIM",
  "Analítica de datos",
];

const COURSE_FAQS = [
  {
    name: "¿Puedo descargar el contenido?",
    text: "Los materiales de apoyo se descargan desde la plataforma del curso.",
  },
  {
    name: "¿Hay certificado?",
    text: "Sí. Al completar el curso se entrega un certificado de aprovechamiento.",
  },
  {
    name: "¿Cómo accedo tras la compra?",
    text: "Compra en línea con Mercado Pago. Tras confirmarse el pago recibirás el acceso por correo.",
  },
];

function absoluteUrl(path: string, siteUrl: string): string {
  if (path === "/") return siteUrl;
  return `${siteUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Serializa JSON-LD escapando caracteres peligrosos para evitar cierre prematuro de `<script>`. */
export function serializeJsonLd(data: unknown): string {
  return JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

/** Genera un nodo Schema.org `BreadcrumbList` con URLs absolutas. */
export function buildBreadcrumbJsonLd(items: BreadcrumbCrumb[], siteUrl = SITE_URL) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, siteUrl),
    })),
  };
}

/** Datos estructurados raíz (`WebSite` + `Person`) compartidos por toda la web pública. */
export function buildRootStructuredData(settings: RootSeoSettings, siteUrl = SITE_URL) {
  const description = trimMetaDescription(settings.tagline);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${siteUrl}/#website`,
        url: siteUrl,
        name: settings.name,
        description,
        inLanguage: ["es-CL", "en"],
        publisher: { "@id": `${siteUrl}/#person` },
      },
      {
        "@type": "Person",
        "@id": `${siteUrl}/#person`,
        name: settings.name,
        jobTitle: settings.title,
        description,
        url: siteUrl,
        email: `mailto:${settings.email}`,
        address: {
          "@type": "PostalAddress",
          addressLocality: settings.location,
          addressCountry: "CL",
        },
        sameAs: [settings.linkedin, settings.github].filter(Boolean),
        image: `${siteUrl}/pablo-garrido-800.jpg`,
        alumniOf: { "@type": "CollegeOrUniversity", name: "Universidad de Concepción" },
        knowsAbout: PERSON_KNOWS_ABOUT,
      },
    ],
  };
}

/** Datos estructurados para `/cv` (`ProfilePage` + `BreadcrumbList`). */
export function buildProfilePageJsonLd(
  settings: Pick<RootSeoSettings, "name" | "title" | "tagline">,
  siteUrl = SITE_URL,
) {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "ProfilePage",
        "@id": `${siteUrl}/cv#profile`,
        url: `${siteUrl}/cv`,
        name: `CV Profesional — ${settings.name}`,
        description: trimMetaDescription(settings.tagline),
        inLanguage: "es-CL",
        mainEntity: { "@id": `${siteUrl}/#person` },
      },
      buildBreadcrumbJsonLd(
        [
          { name: "Inicio", path: "/" },
          { name: "CV Profesional", path: "/cv" },
        ],
        siteUrl,
      ),
    ],
  };
}

/** Datos estructurados para páginas de catálogo (`/proyectos`, `/cursos`): `CollectionPage` + `ItemList` + `BreadcrumbList`. */
export function buildCollectionJsonLd(
  options: {
    path: string;
    name: string;
    description: string;
    items: Array<{ name: string; path: string }>;
  },
  breadcrumbs: BreadcrumbCrumb[],
  siteUrl = SITE_URL,
) {
  const url = absoluteUrl(options.path, siteUrl);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#collection`,
        url,
        name: options.name,
        description: trimMetaDescription(options.description),
        inLanguage: "es-CL",
        isPartOf: { "@id": `${siteUrl}/#website` },
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: options.items.length,
          itemListElement: options.items.map((item, index) => ({
            "@type": "ListItem",
            position: index + 1,
            name: item.name,
            url: absoluteUrl(item.path, siteUrl),
          })),
        },
      },
      buildBreadcrumbJsonLd(breadcrumbs, siteUrl),
    ],
  };
}

function buildInteractiveProjectNode(project: ProjectSeoInput, canonical: string, siteUrl: string) {
  return {
    "@type": "SoftwareApplication",
    "@id": `${canonical}#project`,
    name: project.title,
    description: trimMetaDescription(project.summary),
    url: canonical,
    applicationCategory: "EducationalApplication",
    operatingSystem: "Web",
    inLanguage: "es-CL",
    isAccessibleForFree: true,
    keywords: project.tags.join(", "),
    author: { "@id": `${siteUrl}/#person` },
    offers: { "@type": "Offer", price: "0", priceCurrency: "CLP" },
    ...(project.repoUrl ? { codeRepository: project.repoUrl } : {}),
  };
}

function buildCreativeProjectNode(project: ProjectSeoInput, canonical: string, siteUrl: string) {
  return {
    "@type": "CreativeWork",
    "@id": `${canonical}#project`,
    name: project.title,
    description: trimMetaDescription(project.summary),
    url: canonical,
    genre: project.category,
    inLanguage: "es-CL",
    keywords: project.tags.join(", "),
    author: { "@id": `${siteUrl}/#person` },
    ...(project.repoUrl ? { codeRepository: project.repoUrl } : {}),
  };
}

/** Datos estructurados para `/proyectos/[slug]` (`SoftwareApplication` o `CreativeWork` + `BreadcrumbList`). */
export function buildProjectStructuredData(
  project: ProjectSeoInput,
  isInteractive: boolean,
  siteUrl = SITE_URL,
) {
  const path = `/proyectos/${project.slug}`;
  const canonical = absoluteUrl(path, siteUrl);
  const projectNode = isInteractive
    ? buildInteractiveProjectNode(project, canonical, siteUrl)
    : buildCreativeProjectNode(project, canonical, siteUrl);

  return {
    "@context": "https://schema.org",
    "@graph": [
      projectNode,
      buildBreadcrumbJsonLd(
        [
          { name: "Inicio", path: "/" },
          { name: "Proyectos / MVPs", path: "/proyectos" },
          { name: project.title, path },
        ],
        siteUrl,
      ),
    ],
  };
}

function buildCourseNode(course: CourseSeoInput, siteUrl: string, canonical: string) {
  return {
    "@type": "Course",
    "@id": `${canonical}#course`,
    name: course.title,
    description: trimMetaDescription(course.summary),
    inLanguage: "es-CL",
    courseCode: course.slug,
    url: canonical,
    provider: {
      "@type": "Person",
      "@id": `${siteUrl}/#person`,
      name: site.name,
      url: siteUrl,
    },
    offers: { "@id": `${canonical}#offer` },
  };
}

function buildCourseOfferNode(course: CourseSeoInput, canonical: string) {
  return {
    "@type": "Offer",
    "@id": `${canonical}#offer`,
    itemOffered: { "@id": `${canonical}#course` },
    price: course.priceClp,
    priceCurrency: "CLP",
    availability: "https://schema.org/InStock",
    url: canonical,
  };
}

function buildCourseFaqNode(canonical: string) {
  return {
    "@type": "FAQPage",
    "@id": `${canonical}#faq`,
    mainEntity: COURSE_FAQS.map((faq) => ({
      "@type": "Question",
      name: faq.name,
      acceptedAnswer: { "@type": "Answer", text: faq.text },
    })),
  };
}

/** Datos estructurados conectados para `/cursos/[slug]` (`Course` + `Offer` + `FAQPage` + `BreadcrumbList`). */
export function buildCourseStructuredData(course: CourseSeoInput, siteUrl = SITE_URL) {
  const path = `/cursos/${course.slug}`;
  const canonical = absoluteUrl(path, siteUrl);
  const breadcrumb = buildBreadcrumbJsonLd(
    [
      { name: "Inicio", path: "/" },
      { name: "Cursos", path: "/cursos" },
      { name: course.title, path },
    ],
    siteUrl,
  );

  return {
    "@context": "https://schema.org",
    "@graph": [
      buildCourseNode(course, siteUrl, canonical),
      buildCourseOfferNode(course, canonical),
      buildCourseFaqNode(canonical),
      breadcrumb,
    ],
  };
}

import type { MetadataRoute } from "next";
import { SEO_DEFAULT_DESCRIPTION } from "@/lib/site";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Pablo Garrido — Ingeniería Metalúrgica y Software",
    short_name: "PEGM",
    description: SEO_DEFAULT_DESCRIPTION,
    start_url: "/",
    display: "standalone",
    background_color: "#f8f9fb",
    theme_color: "#0f1a2e",
    lang: "es-CL",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
    ],
  };
}

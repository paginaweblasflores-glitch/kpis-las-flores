import type { MetadataRoute } from "next";

/** Datos del aplicativo instalable (Android, iPhone y computadora). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Gestión Corporativa · Las Flores",
    short_name: "Las Flores",
    description: "Sistema de gestión corporativa de Las Flores, Umaru y Mamina",
    lang: "es-PE",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#1f1c1a",
    icons: [
      { src: "/logos/app-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/logos/app-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/logos/app-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

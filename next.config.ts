import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  devIndicators: false,
  // Los hallazgos se llevan en la hoja de inspección (avisos y enlaces antiguos)
  redirects: async () => [{ source: "/areas/inocuidad/hallazgos", destination: "/areas/inocuidad/inspeccion", permanent: false }],
  experimental: {
    // Páginas ya vistas o precargadas por el menú: se abren al instante desde el navegador.
    // Al guardar algo o cambiar de negocio, Next las descarta y se piden de nuevo.
    staleTimes: { dynamic: 30, static: 120 },
    serverActions: {
      bodySizeLimit: "21mb",
    },
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

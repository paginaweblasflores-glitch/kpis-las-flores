import type { Metadata } from "next";
import { Onest } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { BarraCarga } from "@/components/barra-carga";

const onest = Onest({
  variable: "--font-onest",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: { default: "KPIs Las Flores", template: "%s · KPIs Las Flores" },
  description: "Sistema de reporte mensual de KPIs · Corporación Las Flores S.A.C.",
  icons: { icon: "/logos/flores-icon.png" },
};

const CONTRATO = `
THESIS: Un retablo de datos teñido con los tintes de Ayacucho. La app es la caja (marco eucalipto oscuro) y cada área/empresa un nicho blanco; se rechaza el dashboard genérico de tarjetas iguales y el carmesí del sistema de Logística.
OWN-WORLD: Marco eucalipto oscuro #1A2C27, acción eucalipto #2E5E4E, retama #E2A81E solo para lo seleccionado, cochinilla #A51C30 solo para alertas y el sello de la flor, nichos blancos sobre lana cruda #F4F3EE; campos con borde marcado y sombra interior; Onest con cifras tabulares.
STORY: Cada área sabe qué le falta, completa sus bloques con evidencia y envía; Administración valida; Gerencia lee el estado sin preguntar.
FIRST VIEWPORT: Registrar: encabezado con el negocio activo (definido solo en el menú), meses del año como fila de nichos, progreso de bloques fijo a la izquierda con el botón Enviar, bloques a la derecha.
FORM: Retablo ayacuchano (candidato 3 de 7, seed a11604e6) con la paleta de tintes eucalipto-retama-cochinilla elegida por el usuario.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={`${onest.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full font-sans">
        <div hidden dangerouslySetInnerHTML={{ __html: `<!--${CONTRATO}-->` }} />
        <Suspense fallback={null}>
          <BarraCarga />
        </Suspense>
        {children}
      </body>
    </html>
  );
}

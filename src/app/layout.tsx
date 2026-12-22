import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { BarraCarga } from "@/components/barra-carga";

const letra = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-sistema", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Gestión Corporativa · Las Flores", template: "%s · Gestión Las Flores" },
  description: "Sistema de gestión corporativa — Restaurante Las Flores, Hotel Umaru y Restobar Mamina",
  icons: { icon: "/logos/flores-icon.png", apple: "/logos/app-192.png" },
  appleWebApp: { title: "Las Flores" },
};

export const viewport: Viewport = { themeColor: "#312d2a" };

/**
 * Aplicativo instalable: registra sw.js y guarda el aviso de instalación del navegador, que llega una
 * sola vez y antes de abrir Configuración (lo usa configuracion/instalar-app.tsx).
 */
const APLICATIVO = `addEventListener("beforeinstallprompt",function(e){e.preventDefault();window.__instalar=e;dispatchEvent(new Event("instalar-cambio"))});
addEventListener("appinstalled",function(){window.__instalar=null;dispatchEvent(new Event("instalar-cambio"))});
if("serviceWorker"in navigator)addEventListener("load",function(){navigator.serviceWorker.register("/sw.js",{updateViaCache:"none"}).catch(function(){})});`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE" className={`${letra.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full font-sans">
        <script dangerouslySetInnerHTML={{ __html: APLICATIVO }} />
        <Suspense fallback={null}>
          <BarraCarga />
        </Suspense>
        {children}
      </body>
    </html>
  );
}

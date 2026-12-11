import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { Suspense } from "react";
import "./globals.css";
import { BarraCarga } from "@/components/barra-carga";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  title: { default: "Gestión Corporativa · Las Flores", template: "%s · Gestión Las Flores" },
  description: "Sistema de gestión corporativa — Restaurante Las Flores, Hotel Umaru y Restobar Mamina",
  icons: { icon: "/logos/flores-icon.png" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-PE" className={`${inter.variable} h-full antialiased`} suppressHydrationWarning>
      <body className="min-h-full font-sans">
        <Suspense fallback={null}>
          <BarraCarga />
        </Suspense>
        {children}
      </body>
    </html>
  );
}

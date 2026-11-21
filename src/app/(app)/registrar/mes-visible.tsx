"use client";

import { useEffect } from "react";

/** En móvil la fila de meses se desplaza: centra el mes elegido al cargar. */
export function MesVisible() {
  useEffect(() => {
    document.querySelector('nav[aria-label="Mes del reporte"] [aria-current="page"]')?.scrollIntoView({ block: "nearest", inline: "center" });
  }, []);
  return null;
}

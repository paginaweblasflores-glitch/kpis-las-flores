---
name: Gestión Corporativa Las Flores
description: Sistema interno de indicadores. Una pregunta por pantalla, la cifra primero y el detalle a un clic. Paleta «Secoya» (grafito, petróleo y piedra).
colors:
  accion-petroleo: "#2c5967"
  menu-y-total-grafito: "#312d2a"
  fondo-piedra: "#efece8"
  tarjeta: "#ffffff"
  cabecera-tabla: "#e8e3dd"
  borde: "#ddd7d0"
  borde-campo: "#918982"
  tinta: "#1c1917"
  bien: "#2e7d32"
  atencion: "#8f5500"
  mal: "#b3261e"
typography:
  body:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
---

# Diseño

Los valores viven en `src/app/globals.css` (`@theme`). Las piezas comunes, en `src/components/ui.tsx` y `src/components/gc/ui.tsx`.

- **Color.** Decisión del usuario (22/12/2026): se mantiene grafito + petróleo + piedra; no cambiar de color base. Petróleo solo para acción, enlaces y selección. Verde, ámbar y rojo solo para bien, atención y mal, siempre con ícono, signo o palabra. Las fases y series usan `src/lib/paleta.ts` en barras y gráficos, nunca en texto.
- **Letra.** Una familia. Tamaños: 12, 13, 14, 16, 18, 22, 26 (título de pantalla) y 28 px (cifra). Encabezados de tabla en 13 px, sin mayúsculas.
- **Medidas.** Tarjetas 14 px de esquina; botones y campos 10 px y 40 px de alto; piezas pequeñas 8 px. Dos sombras: `shadow-card` y `shadow-pop`.
- **Tablas.** Banda de encabezado, solo líneas horizontales, cifras tabulares alineadas a la derecha y luego su cambio. Total: `fila-total` (grafito), una por tabla.
- **Ficha de indicador.** Cifra a la izquierda sobre fondo suave, gráfico a la derecha, registros plegados.
- **Celular.** La página no se desplaza de lado; `min-w` de tablas cortas solo desde `sm`.
- **Contraste.** Texto 4.5:1 o más, bordes de campo 3:1. Volver a medir al cambiar un color.

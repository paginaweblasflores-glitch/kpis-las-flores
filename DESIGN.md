---
name: Gestión Corporativa Las Flores
description: Sistema interno de indicadores. Una pregunta por pantalla, la cifra primero y el detalle a un clic. Paleta «Secoya» (grafito, petróleo y piedra).
colors:
  accion-petroleo: "#1f5768"
  menu-grafito: "#1f1c1a"
  fondo-piedra: "#ebe7e2"
  tarjeta: "#ffffff"
  cabecera-tabla: "#dce7ea"
  borde: "#d8d1c9"
  borde-campo: "#877e76"
  tinta: "#171412"
  bien: "#2e7d32"
  atencion: "#8f5500"
  mal: "#b3261e"
typography:
  body:
    fontFamily: "Plus Jakarta Sans, ui-sans-serif, system-ui, sans-serif"
---

# Diseño

Los valores viven en `src/app/globals.css` (`@theme`). Las piezas comunes, en `src/components/ui.tsx` y `src/components/gc/ui.tsx`.

- **Color.** Decisión del usuario (22/12/2026): familia grafito + petróleo + piedra. Se pueden afinar tonos, no pasar a otro color. Petróleo profundo `#143b48` (`bg-deep`) para la cifra principal y los totales. Petróleo solo para acción, enlaces y selección. Verde, ámbar y rojo solo para bien, atención y mal, siempre con ícono, signo o palabra. Las fases y series usan `src/lib/paleta.ts` en barras y gráficos, nunca en texto.
- **Letra.** Una familia. Tamaños: 12, 13, 14, 16, 18, 22, 28 (título) y 32 px (cifra de la ficha). Encabezados de tabla en 13 px, sin mayúsculas.
- **Medidas.** Tarjetas 14 px de esquina; botones y campos 10 px y 40 px de alto; piezas pequeñas 8 px. Dos sombras: `shadow-card` y `shadow-pop`.
- **Tablas.** Banda de encabezado, solo líneas horizontales, cifras tabulares alineadas a la derecha y luego su cambio. Total: `fila-total` (petróleo profundo), una por tabla.
- **Organización.** Decisión del usuario (22/12/2026): los módulos y la forma de presentar los datos en cada pantalla no se reorganizan; el rediseño es solo de color y estilo. El Panel va en tablas, no en tarjetas de cifras.
- **Ficha de indicador.** Cifra a la izquierda sobre petróleo profundo, gráfico a la derecha, registros plegados.
- **Celular.** La página no se desplaza de lado; `min-w` de tablas cortas solo desde `sm`.
- **Contraste.** Texto 4.5:1 o más, bordes de campo 3:1. Volver a medir al cambiar un color.

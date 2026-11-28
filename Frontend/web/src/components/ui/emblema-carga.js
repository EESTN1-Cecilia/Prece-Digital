import { h } from "../../layouts/site-layout.js";

/* Indicador de carga de Prece Digital: el emblema de usuario (la insignia
   ondulada del encabezado) con su contorno girando y la palabra "Cargando...".
   La misma figura esta en index.html para la primera carga de la pagina. */

export const ONDA_EMBLEMA = "M93.7 50.0L93.1 52.3L91.4 54.3L89.0 56.2L86.6 57.8L84.6 59.3L83.6 60.9L83.5 62.9L84.2 65.2L85.2 67.9L86.0 70.8L86.2 73.5L85.4 75.7L83.5 77.1L80.9 77.8L77.9 77.9L75.0 77.8L72.6 77.9L70.7 78.6L69.5 80.1L68.7 82.4L67.9 85.2L66.9 88.0L65.5 90.3L63.5 91.6L61.2 91.7L58.6 90.7L56.2 89.0L53.9 87.2L51.9 85.8L50.0 85.3L48.1 85.8L46.1 87.2L43.8 89.0L41.4 90.7L38.8 91.7L36.5 91.6L34.5 90.3L33.1 88.0L32.1 85.2L31.3 82.4L30.5 80.1L29.3 78.6L27.4 77.9L25.0 77.8L22.1 77.9L19.1 77.8L16.5 77.1L14.6 75.7L13.8 73.5L14.0 70.8L14.8 67.9L15.8 65.2L16.5 62.9L16.4 60.9L15.4 59.3L13.4 57.8L11.0 56.2L8.6 54.3L6.9 52.3L6.3 50.0L6.9 47.7L8.6 45.7L11.0 43.8L13.4 42.2L15.4 40.7L16.4 39.1L16.5 37.1L15.8 34.8L14.8 32.1L14.0 29.2L13.8 26.5L14.6 24.3L16.5 22.9L19.1 22.2L22.1 22.1L25.0 22.2L27.4 22.1L29.3 21.4L30.5 19.9L31.3 17.6L32.1 14.8L33.1 12.0L34.5 9.7L36.5 8.4L38.8 8.3L41.4 9.3L43.8 11.0L46.1 12.8L48.1 14.2L50.0 14.7L51.9 14.2L53.9 12.8L56.2 11.0L58.6 9.3L61.2 8.3L63.5 8.4L65.5 9.7L66.9 12.0L67.9 14.8L68.7 17.6L69.5 19.9L70.7 21.4L72.6 22.1L75.0 22.2L77.9 22.1L80.9 22.2L83.5 22.9L85.4 24.3L86.2 26.5L86.0 29.2L85.2 32.1L84.2 34.8L83.5 37.1L83.6 39.1L84.6 40.7L86.6 42.2L89.0 43.8L91.4 45.7L93.1 47.7Z";

export function EmblemaSvg({ tamano = 96 }) {
  return h(
    "svg",
    { className: "emblema-carga__svg", width: tamano, height: tamano, viewBox: "0 0 100 100", "aria-hidden": "true", focusable: "false" },
    h(
      "g",
      { className: "emblema-carga__contorno" },
      h("path", { d: ONDA_EMBLEMA, fill: "#93c5dd", stroke: "#3d4a9a", strokeWidth: 6, strokeLinejoin: "round" })
    ),
    h("circle", { cx: 52, cy: 39, r: 9, fill: "#ffffff" }),
    h("circle", { cx: 50, cy: 38, r: 9, fill: "#93c5dd", stroke: "#3d4a9a", strokeWidth: 5 }),
    h("path", { d: "M28 80 C28 62 38 54 50 54 C62 54 72 62 72 80", fill: "none", stroke: "#ffffff", strokeWidth: 9, strokeLinecap: "round", transform: "translate(2 1)" }),
    h("path", { d: "M28 80 C28 62 38 54 50 54 C62 54 72 62 72 80", fill: "none", stroke: "#3d4a9a", strokeWidth: 5, strokeLinecap: "round" })
  );
}

export function EmblemaCarga({ texto = null, tamano = 96, pantallaCompleta = false }) {
  return h(
    "div",
    { className: `emblema-carga${pantallaCompleta ? " emblema-carga--pantalla" : ""}`, role: "status", "aria-live": "polite" },
    h(EmblemaSvg, { tamano }),
    h("p", { className: "emblema-carga__palabra" }, "Cargando..."),
    texto ? h("p", { className: "emblema-carga__detalle" }, texto) : null
  );
}

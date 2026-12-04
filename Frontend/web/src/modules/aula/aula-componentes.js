import React, { useEffect, useRef } from "react";
import { h } from "../../layouts/site-layout.js";
import { iniciales } from "./aula-datos.js";

/* Piezas chicas compartidas por las pantallas de Aula Prece (prefijo CSS ap-). */

const TRAZOS = {
  muro: "M4 5h16v11H8l-4 4V5zM8 9h8M8 12h5",
  trabajos: "M7 3h10v18H7zM10 3v2h4V3M10 10l1.5 1.5L14 9M10 15h4",
  evaluaciones: "M12 4l9 5-9 5-9-5 9-5zM7 11.5V16c3 2 7 2 10 0v-4.5",
  personas: "M9 11a3 3 0 100-6 3 3 0 000 6zM3 19c0-3 3-5 6-5s6 2 6 5M16 11a2.5 2.5 0 100-5M17 14c2.5.5 4 2.3 4 5",
  calificaciones: "M4 20h16M7 16v-5M12 16V7M17 16v-8",
  mas: "M12 5v14M5 12h14",
  pin: "M9 4h6l-1 6 3 3H7l3-3-1-6zM12 13v7",
  borrar: "M5 7h14M10 11v6M14 11v6M7 7l1 13h8l1-13M9 7V4h6v3",
  enlace: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
  reloj: "M12 21a9 9 0 100-18 9 9 0 000 18zM12 7v5l3 2",
  check: "M5 12.5l4.5 4.5L19 7.5",
  volver: "M15 5l-7 7 7 7",
  cerrar: "M6 6l12 12M18 6L6 18",
  alerta: "M12 4l9 16H3l9-16zM12 10v4M12 17h.01"
};

export function Icono({ nombre, className = "ap-ico" }) {
  return h(
    "svg",
    { className, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.9, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" },
    h("path", { d: TRAZOS[nombre] ?? TRAZOS.muro })
  );
}

export function Chip({ tono = "gris", children, titulo }) {
  return h("span", { className: `ap-chip ap-chip--${tono}`, title: titulo }, children);
}

export function Avatar({ texto, tono = "indigo", chico = false }) {
  return h("span", { className: `ap-av ap-av--${tono}${chico ? " ap-av--chico" : ""}`, "aria-hidden": "true" }, iniciales(texto));
}

export function Boton({ tono = "claro", chico = false, icono, children, ...props }) {
  return h("button", { type: "button", className: `ap-btn ap-btn--${tono}${chico ? " ap-btn--chico" : ""}`, ...props }, icono ? h(Icono, { nombre: icono }) : null, children);
}

export function Campo({ etiqueta, ayuda, error, children, ancho }) {
  return h(
    "label",
    { className: `ap-campo${ancho ? ` ap-campo--${ancho}` : ""}` },
    h("span", { className: "ap-campo__etq" }, etiqueta),
    children,
    error ? h("span", { className: "ap-campo__error", role: "alert" }, error) : ayuda ? h("span", { className: "ap-campo__ayuda" }, ayuda) : null
  );
}

export function Aviso({ tono = "error", children }) {
  if (!children) return null;
  return h("div", { className: `ap-aviso ap-aviso--${tono}`, role: tono === "error" ? "alert" : "status" }, children);
}

/* Panel lateral para altas y correcciones: Escape cierra y el foco vuelve a quien lo abrio. */
export function Panel({ titulo, ceja, onCerrar, children, pie }) {
  const ref = useRef(null);

  useEffect(() => {
    const previo = document.activeElement;
    ref.current?.querySelector("input, textarea, select, button")?.focus();
    const alTeclear = (evento) => {
      if (evento.key === "Escape") onCerrar();
    };
    document.addEventListener("keydown", alTeclear);
    return () => {
      document.removeEventListener("keydown", alTeclear);
      previo?.focus?.();
    };
  }, []);

  return h(
    "div",
    { className: "ap-velo", onMouseDown: (e) => e.target === e.currentTarget && onCerrar() },
    h(
      "section",
      { className: "ap-panel", role: "dialog", "aria-modal": "true", "aria-label": titulo, ref },
      h(
        "header",
        { className: "ap-panel__cab" },
        h("div", null, ceja ? h("p", { className: "ap-ceja" }, ceja) : null, h("h2", null, titulo)),
        h("button", { type: "button", className: "ap-icono-btn", onClick: onCerrar, "aria-label": "Cerrar", title: "Cerrar" }, h(Icono, { nombre: "cerrar" }))
      ),
      h("div", { className: "ap-panel__cuerpo" }, children),
      pie ? h("footer", { className: "ap-panel__pie" }, pie) : null
    )
  );
}

export function mensajeDeError(error) {
  /* ErrorApi trae los errores por campo en `campos` ({ campo: mensaje }). */
  const campos = error?.campos ? Object.values(error.campos).filter(Boolean) : [];
  if (campos.length) return [...new Set(campos)].join(" ");
  return error?.mensaje ?? error?.message ?? "No se pudo completar la acción.";
}

import React, { useCallback, useEffect, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { LoadingState, ErrorState } from "../../components/common/state-handlers.js";
import { AulaService } from "./aula-service.js";
import { SECCIONES, codigoMateria, seccionValida } from "./aula-datos.js";
import { Icono, mensajeDeError } from "./aula-componentes.js";
import MuroAula from "./aula-muro.js";
import TrabajosAula from "./aula-trabajos.js";
import EvaluacionesAula from "./aula-evaluaciones.js";
import PersonasAula from "./aula-personas.js";
import CalificacionesAula from "./aula-calificaciones.js";

/* Aula Prece (piloto) · un aula: riel con las secciones y la hoja de la seccion abierta. */

const VISTAS = { muro: MuroAula, trabajos: TrabajosAula, evaluaciones: EvaluacionesAula, personas: PersonasAula, calificaciones: CalificacionesAula };

function Riel({ aula, seccion, trabajosAbiertos }) {
  const grupos = [...new Set(SECCIONES.map((s) => s.grupo))];
  const sub = [aula.orientacion, aula.turno ? aula.turno[0].toUpperCase() + aula.turno.slice(1) : null].filter(Boolean).join(" · ") || (aula.dePrueba ? "Aula de prueba" : "");
  return h(
    "nav",
    { className: "ap-riel", "aria-label": "Secciones del aula" },
    h("a", { className: "ap-riel__volver", href: "#/aula" }, h(Icono, { nombre: "volver" }), "Mis aulas"),
    h(
      "div",
      { className: "ap-riel__aula" },
      h("span", { className: "ap-cod" }, `${codigoMateria(aula.materia)} · ${aula.grupoTaller ?? `${aula.anio}°${aula.division}`}`),
      h("strong", null, aula.materia),
      h("span", null, sub)
    ),
    grupos.map((grupo) => [
      h("p", { key: `g-${grupo}`, className: "ap-riel__grupo" }, grupo),
      ...SECCIONES.filter((s) => s.grupo === grupo).map((s) =>
        h(
          "a",
          { key: s.id, href: `#/aula/${encodeURIComponent(aula.id)}/${s.id}`, className: seccion === s.id ? "is-on" : "", "aria-current": seccion === s.id ? "page" : undefined },
          h(Icono, { nombre: s.id }),
          s.titulo,
          s.id === "trabajos" && trabajosAbiertos ? h("em", null, trabajosAbiertos) : null
        )
      )
    ]),
    h("div", { className: "ap-riel__pie" }, h("b", null, "Aula en prueba"), "Las notas que cargues acá quedan en el aula: todavía no pasan a la planilla de calificaciones.")
  );
}

export default function AulaView({ aulaId, seccion: seccionPedida }) {
  const seccion = seccionValida(seccionPedida);
  const [aula, setAula] = useState(null);
  const [error, setError] = useState(null);
  const [trabajosAbiertos, setTrabajosAbiertos] = useState(0);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      const [detalle, trabajos] = await Promise.all([AulaService.detalle(aulaId), AulaService.trabajos(aulaId)]);
      setAula(detalle);
      setTrabajosAbiertos(trabajos.filter((t) => t.estado === "publicado").length);
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, [aulaId]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  if (error) return h("div", { className: "ap-pagina" }, h(ErrorState, { mensaje: error, onRetry: cargar }));
  if (!aula) return h("div", { className: "ap-pagina" }, h(LoadingState, { mensaje: "Abriendo el aula…" }));

  const Vista = VISTAS[seccion];
  return h(
    "div",
    { className: "ap-pagina ap-pagina--aula" },
    h(Riel, { aula, seccion, trabajosAbiertos }),
    h("main", { className: "ap-zona" }, h(Vista, { key: `${aulaId}-${seccion}`, aula, aulaId, onCambio: cargar }))
  );
}

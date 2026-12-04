import React, { useCallback, useEffect, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { LoadingState, ErrorState } from "../../components/common/state-handlers.js";
import { AulaService } from "./aula-service.js";
import { fechaCorta, formatoNota, nombreAlumno, promedioColumna, textoPlano, tonoNota } from "./aula-datos.js";
import { Chip, Icono, mensajeDeError } from "./aula-componentes.js";
import { PanelCorreccion } from "./aula-correccion.js";

function Casillero({ registro }) {
  const tono = tonoNota(registro);
  if (tono === "vacio") return h("span", { className: "ap-nota-cel ap-nota-cel--vacio", "aria-label": "Sin cargar" }, "·");
  if (registro.estado === "sin_entregar") return h("span", { className: "ap-nota-cel ap-nota-cel--alerta", title: "Sin entregar (cuenta como 1)" }, "✕");
  return h("span", { className: `ap-nota-cel ap-nota-cel--${tono}`, title: textoPlano(registro.devolucion) || undefined }, registro.nota === null ? "…" : formatoNota(registro.nota));
}

export default function CalificacionesAula({ aula }) {
  const [matriz, setMatriz] = useState(null);
  const [error, setError] = useState(null);
  const [corrigiendo, setCorrigiendo] = useState(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setMatriz(await AulaService.calificaciones(aula.id));
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, [aula.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const conPromedio = (matriz?.filas ?? []).filter((f) => f.promedio !== null);
  const tea = conPromedio.filter((f) => f.valoracion === "TEA").length;
  const promedioCurso = conPromedio.length ? Math.round((conPromedio.reduce((s, f) => s + f.promedio, 0) / conPromedio.length) * 10) / 10 : null;

  return h(
    "section",
    { className: "ap-hoja" },
    h(
      "header",
      { className: "ap-cab" },
      h("div", null, h("p", { className: "ap-ceja" }, `${aula.materia} · ${aula.curso}`), h("h1", null, "Calificaciones del aula"), h("p", { className: "ap-sub" }, "Cada columna es un trabajo con nota o una evaluación. El promedio respeta el peso que le diste a cada uno. Tocá el título de una columna para cargar sus notas."))
    ),
    h("div", { className: "ap-banda" }, h(Icono, { nombre: "alerta" }), h("div", null, h("b", null, "Aula en prueba"), h("span", null, "Estas notas quedan en el aula. Cuando decidas seguir con Aula Prece, se conectan con tu planilla de calificaciones."))),
    error ? h(ErrorState, { mensaje: error, onRetry: cargar }) : !matriz ? h(LoadingState, null) : !matriz.actividades.length
      ? h("div", { className: "ap-vacio" }, h("strong", null, "Todavía no hay nada para calificar"), h("span", null, "Las columnas aparecen cuando publicás un trabajo con nota o programás una evaluación."))
      : h(
          "div",
          { className: "ap-tabla-envoltura" },
          h(
            "table",
            { className: "ap-tabla ap-tabla--matriz" },
            h(
              "thead",
              null,
              h(
                "tr",
                null,
                h("th", { scope: "col" }, "Alumno"),
                matriz.actividades.map((a) =>
                  h("th", { key: a.clave, scope: "col", className: a.tipo === "evaluacion" ? "is-eval" : "" }, h("button", { type: "button", className: "ap-col", onClick: () => setCorrigiendo(a), title: `Cargar notas de ${a.titulo}` }, h("b", null, a.titulo), h("span", null, [a.fecha ? fechaCorta(a.fecha, { conHora: false }) : null, `peso ${a.peso}`].filter(Boolean).join(" · "))))
                ),
                h("th", { scope: "col" }, "Promedio"),
                h("th", { scope: "col" }, "Valoración")
              )
            ),
            h(
              "tbody",
              null,
              matriz.filas.map((fila) =>
                h(
                  "tr",
                  { key: fila.alumno.id },
                  h("th", { scope: "row" }, nombreAlumno(fila.alumno)),
                  matriz.actividades.map((a) => h("td", { key: a.clave, className: a.tipo === "evaluacion" ? "is-eval" : "" }, h(Casillero, { registro: fila.notas[a.clave] }))),
                  h("td", null, fila.promedio === null ? h("span", { className: "ap-mut" }, "—") : h("span", { className: "ap-promedio" }, formatoNota(fila.promedio))),
                  h("td", null, fila.valoracion ? h(Chip, { tono: fila.valoracion === "TEA" ? "ok" : "aviso" }, fila.valoracion) : null)
                )
              )
            ),
            h(
              "tfoot",
              null,
              h(
                "tr",
                null,
                h("th", { scope: "row" }, "Promedio del curso"),
                matriz.actividades.map((a) => h("td", { key: a.clave }, formatoNota(promedioColumna(matriz.filas, a.clave)))),
                h("td", null, formatoNota(promedioCurso)),
                h("td", { className: "ap-mut" }, conPromedio.length ? `${tea} TEA · ${conPromedio.length - tea} TEP` : "")
              )
            )
          )
        ),
    h("p", { className: "ap-nota" }, "✕ sin entregar cuenta como 1 · · todavía sin nota · 7 o más es TEA."),
    corrigiendo ? h(PanelCorreccion, { aula, actividad: { tipo: corrigiendo.tipo, id: corrigiendo.id, titulo: corrigiendo.titulo }, onCerrar: () => setCorrigiendo(null), onCambio: cargar }) : null
  );
}

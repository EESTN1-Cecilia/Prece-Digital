import React, { useEffect, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { LoadingState } from "../../components/common/state-handlers.js";
import { AulaService } from "./aula-service.js";
import { nombreAlumno, valoracionDe } from "./aula-datos.js";
import { Aviso, Boton, Chip, Panel, mensajeDeError } from "./aula-componentes.js";

/* Panel de correccion de una actividad (trabajo o evaluacion): estado de la
   entrega, nota 1 a 10 y devolucion por alumno. Cada fila se guarda sola. */

const ESTADOS = [
  ["corregido", "Corregido"],
  ["entregado", "Entregado"],
  ["tarde", "Entregó tarde"],
  ["sin_entregar", "Sin entregar"]
];

function FilaCorreccion({ aulaId, actividad, alumno, inicial, onGuardada }) {
  const [datos, setDatos] = useState({ estado: inicial?.estado ?? "corregido", nota: inicial?.nota ?? "", devolucion: inicial?.devolucion ?? "" });
  const [estado, setEstado] = useState(inicial ? "guardada" : "nueva");
  const [error, setError] = useState(null);
  const poner = (campo) => (e) => {
    setDatos((d) => ({ ...d, [campo]: e.target.value }));
    setEstado("cambiada");
  };

  const guardar = async () => {
    setEstado("guardando");
    setError(null);
    try {
      await AulaService.guardarNota(aulaId, { alumnoId: alumno.id, actividadTipo: actividad.tipo, actividadId: actividad.id, estado: datos.estado, nota: datos.estado === "sin_entregar" ? null : datos.nota, devolucion: datos.devolucion });
      setEstado("guardada");
      onGuardada();
    } catch (err) {
      setEstado("cambiada");
      setError(mensajeDeError(err));
    }
  };

  const val = datos.estado === "sin_entregar" ? "TEP" : valoracionDe(datos.nota);
  return h(
    "tr",
    null,
    h("th", { scope: "row" }, nombreAlumno(alumno)),
    h("td", null, h("select", { className: "ap-entrada ap-entrada--chica", value: datos.estado, onChange: poner("estado"), "aria-label": `Estado de ${nombreAlumno(alumno)}` }, ESTADOS.map(([id, t]) => h("option", { key: id, value: id }, t)))),
    h("td", null, h("input", { className: "ap-entrada ap-entrada--nota", type: "number", min: 1, max: 10, step: 0.5, value: datos.estado === "sin_entregar" ? "" : datos.nota, disabled: datos.estado === "sin_entregar", onChange: poner("nota"), "aria-label": `Nota de ${nombreAlumno(alumno)}` })),
    h("td", null, val ? h(Chip, { tono: val === "TEA" ? "ok" : "aviso" }, val) : h("span", { className: "ap-mut" }, "—")),
    h("td", null, h("input", { className: "ap-entrada ap-entrada--chica", placeholder: "Devolución para el alumno", value: datos.devolucion, maxLength: 2000, onChange: poner("devolucion"), "aria-label": `Devolución para ${nombreAlumno(alumno)}` }), error ? h("span", { className: "ap-campo__error", role: "alert" }, error) : null),
    h(
      "td",
      { className: "ap-td-accion" },
      estado === "guardada" ? h(Chip, { tono: "ok" }, "Guardada") : h(Boton, { chico: true, tono: "primario", onClick: guardar, disabled: estado === "guardando" || (estado === "nueva" && !datos.nota && datos.estado !== "sin_entregar") }, estado === "guardando" ? "…" : "Guardar")
    )
  );
}

export function PanelCorreccion({ aula, actividad, onCerrar, onCambio }) {
  const [matriz, setMatriz] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    AulaService.calificaciones(aula.id).then(setMatriz).catch((err) => setError(mensajeDeError(err)));
  }, [aula.id]);

  const clave = `${actividad.tipo}-${actividad.id}`;
  return h(
    Panel,
    { titulo: actividad.titulo, ceja: actividad.tipo === "trabajo" ? "Corregir trabajo" : "Notas de la evaluación", onCerrar, pie: h(Boton, { onClick: onCerrar }, "Listo") },
    h("p", { className: "ap-mut" }, "Nota de 1 a 10: 7 o más es TEA. «Sin entregar» cuenta como 1 en el promedio."),
    h(Aviso, null, error),
    !matriz && !error
      ? h(LoadingState, null)
      : matriz
        ? h(
            "div",
            { className: "ap-tabla-envoltura" },
            h(
              "table",
              { className: "ap-tabla ap-tabla--correccion" },
              h("thead", null, h("tr", null, ["Alumno", "Entrega", "Nota", "", "Devolución", ""].map((t, i) => h("th", { key: i, scope: "col" }, t)))),
              h("tbody", null, matriz.filas.map((fila) => h(FilaCorreccion, { key: fila.alumno.id, aulaId: aula.id, actividad, alumno: fila.alumno, inicial: fila.notas[clave], onGuardada: onCambio })))
            )
          )
        : null
  );
}

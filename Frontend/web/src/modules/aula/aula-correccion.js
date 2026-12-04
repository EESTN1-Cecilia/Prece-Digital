import React, { Fragment, useCallback, useEffect, useMemo, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { LoadingState } from "../../components/common/state-handlers.js";
import { textoVisible } from "../../../../../Shared/src/html-seguro.mjs";
import { AulaService } from "./aula-service.js";
import { formatoNota, nombreAlumno, textoPlano, valoracionDe } from "./aula-datos.js";
import { Aviso, Boton, Chip, Panel, mensajeDeError } from "./aula-componentes.js";
import { EditorTexto } from "./aula-editor.js";

/* Correccion de una actividad (trabajo o evaluacion): estado de la entrega, nota 1 a 10
   y devolucion con formato por alumno. Cada fila se guarda sola.
   Se muestra dentro de la tarjeta de la actividad (SeccionCorreccion) o, desde la
   planilla de calificaciones, en una ventana (PanelCorreccion). */

const ESTADOS = [
  ["corregido", "Corregido"],
  ["entregado", "Entregado"],
  ["tarde", "Entregó tarde"],
  ["sin_entregar", "Sin entregar"]
];
const MAX_DEVOLUCION = 2000;
const COLUMNAS = 6;

function FilaCorreccion({ aulaId, actividad, alumno, inicial, onGuardada }) {
  const [datos, setDatos] = useState({ estado: inicial?.estado ?? "corregido", nota: inicial?.nota ?? "", devolucion: inicial?.devolucion ?? "" });
  const [estado, setEstado] = useState(inicial ? "guardada" : "nueva");
  const [error, setError] = useState(null);
  const [editando, setEditando] = useState(false);
  const poner = (campo) => (e) => {
    setDatos((d) => ({ ...d, [campo]: e.target.value }));
    setEstado("cambiada");
  };
  const ponerDevolucion = useCallback((html) => {
    setDatos((d) => (d.devolucion === html ? d : { ...d, devolucion: html }));
    setEstado((e) => (e === "guardando" ? e : "cambiada"));
  }, []);

  const guardar = async () => {
    setEstado("guardando");
    setError(null);
    try {
      await AulaService.guardarNota(aulaId, { alumnoId: alumno.id, actividadTipo: actividad.tipo, actividadId: actividad.id, estado: datos.estado, nota: datos.estado === "sin_entregar" ? null : datos.nota, devolucion: datos.devolucion });
      setEstado("guardada");
      setEditando(false);
      onGuardada();
    } catch (err) {
      setEstado("cambiada");
      setError(mensajeDeError(err));
    }
  };

  const val = datos.estado === "sin_entregar" ? "TEP" : valoracionDe(datos.nota);
  const resumen = textoPlano(datos.devolucion);
  const largo = textoVisible(datos.devolucion ?? "").length;
  const nombre = nombreAlumno(alumno);

  return h(
    Fragment,
    null,
    h(
      "tr",
      { className: editando ? "ap-fila-abierta" : "" },
      h("th", { scope: "row" }, nombre),
      h("td", null, h("select", { className: "ap-entrada ap-entrada--chica", value: datos.estado, onChange: poner("estado"), "aria-label": `Estado de ${nombre}` }, ESTADOS.map(([id, t]) => h("option", { key: id, value: id }, t)))),
      h("td", null, h("input", { className: "ap-entrada ap-entrada--nota", type: "number", min: 1, max: 10, step: 0.5, value: datos.estado === "sin_entregar" ? "" : datos.nota, disabled: datos.estado === "sin_entregar", onChange: poner("nota"), "aria-label": `Nota de ${nombre}` })),
      h("td", null, val ? h(Chip, { tono: val === "TEA" ? "ok" : "aviso" }, val) : h("span", { className: "ap-mut" }, "—")),
      h(
        "td",
        null,
        h(
          "button",
          { type: "button", className: `ap-devo${resumen ? " ap-devo--con" : ""}`, onClick: () => setEditando((v) => !v), "aria-expanded": editando, "aria-label": `Devolución para ${nombre}` },
          h("span", null, resumen || "Escribir devolución…"),
          h("i", null, editando ? "Cerrar" : "✎")
        ),
        error ? h("span", { className: "ap-campo__error", role: "alert" }, error) : null
      ),
      h(
        "td",
        { className: "ap-td-accion" },
        estado === "guardada" ? h(Chip, { tono: "ok" }, "Guardada") : h(Boton, { chico: true, tono: "primario", onClick: guardar, disabled: estado === "guardando" || (estado === "nueva" && !datos.nota && datos.estado !== "sin_entregar" && !resumen) }, estado === "guardando" ? "…" : "Guardar")
      )
    ),
    editando
      ? h(
          "tr",
          { className: "ap-fila-editor" },
          h(
            "td",
            { colSpan: COLUMNAS },
            h(
              "div",
              { className: "ap-devo-editor" },
              h(EditorTexto, { etiqueta: `Devolución para ${nombre}`, placeholder: "Qué estuvo bien y qué tiene que mejorar…", alto: 96, valorInicial: datos.devolucion, onCambio: ponerDevolucion }),
              h(
                "div",
                { className: "ap-devo-editor__pie" },
                h("span", { className: largo > MAX_DEVOLUCION ? "ap-campo__error" : "ap-mut" }, `${largo} / ${MAX_DEVOLUCION} caracteres`),
                h("span", { className: "ap-fila" }, h(Boton, { chico: true, onClick: () => setEditando(false) }, "Listo"), h(Boton, { chico: true, tono: "primario", onClick: guardar, disabled: estado === "guardando" || largo > MAX_DEVOLUCION }, estado === "guardando" ? "…" : "Guardar"))
              )
            )
          )
        )
      : null
  );
}

const FILTROS = [
  ["todos", "Todos"],
  ["pendientes", "Sin corregir"],
  ["corregidos", "Corregidos"]
];

/* Trae la planilla del aula y la mantiene al dia cuando se guarda una fila. */
function useMatriz(aulaId) {
  const [matriz, setMatriz] = useState(null);
  const [error, setError] = useState(null);
  const cargar = useCallback(() => AulaService.calificaciones(aulaId).then((m) => { setMatriz(m); setError(null); }).catch((err) => setError(mensajeDeError(err))), [aulaId]);
  useEffect(() => {
    cargar();
  }, [cargar]);
  return { matriz, error, recargar: cargar };
}

function CuerpoCorreccion({ aula, actividad, onCambio, conFiltros = false }) {
  const { matriz, error, recargar } = useMatriz(aula.id);
  const [filtro, setFiltro] = useState("todos");
  const clave = `${actividad.tipo}-${actividad.id}`;

  const resumen = useMemo(() => {
    const notas = (matriz?.filas ?? []).map((f) => f.notas[clave]).filter(Boolean);
    const conNota = notas.filter((n) => n.nota !== null && n.nota !== undefined);
    return {
      corregidos: conNota.length,
      tea: conNota.filter((n) => n.nota >= 7).length,
      tep: conNota.filter((n) => n.nota < 7).length,
      promedio: conNota.length ? conNota.reduce((t, n) => t + n.nota, 0) / conNota.length : null
    };
  }, [matriz, clave]);

  const filas = (matriz?.filas ?? []).filter((fila) => {
    const registro = fila.notas[clave];
    const corregido = Boolean(registro) && registro.nota !== null && registro.nota !== undefined;
    return filtro === "todos" || (filtro === "corregidos" ? corregido : !corregido);
  });
  const total = matriz?.filas?.length ?? 0;
  const cuenta = { todos: total, pendientes: total - resumen.corregidos, corregidos: resumen.corregidos };

  const guardada = () => {
    recargar();
    onCambio?.();
  };

  return h(
    Fragment,
    null,
    conFiltros && matriz
      ? h(
          "div",
          { className: "ap-corr__cab" },
          h("p", { className: "ap-mut" }, "Nota de 1 a 10: 7 o más es TEA. «Sin entregar» cuenta como 1 en el promedio."),
          h("div", { className: "ap-filtros ap-filtros--chicos", role: "tablist" }, FILTROS.map(([id, t]) => h("button", { key: id, type: "button", role: "tab", "aria-selected": filtro === id, className: filtro === id ? "is-on" : "", onClick: () => setFiltro(id) }, `${t} ${cuenta[id]}`)))
        )
      : h("p", { className: "ap-mut" }, "Nota de 1 a 10: 7 o más es TEA. «Sin entregar» cuenta como 1 en el promedio."),
    conFiltros && matriz && resumen.corregidos
      ? h("p", { className: "ap-corr__resumen" }, `${resumen.tea} TEA · ${resumen.tep} TEP · promedio ${formatoNota(Math.round(resumen.promedio * 10) / 10)}`)
      : null,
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
              h("tbody", null, filas.length ? filas.map((fila) => h(FilaCorreccion, { key: fila.alumno.id, aulaId: aula.id, actividad, alumno: fila.alumno, inicial: fila.notas[clave], onGuardada: guardada })) : h("tr", null, h("td", { colSpan: COLUMNAS, className: "ap-mut" }, "No hay alumnos en este filtro.")))
            )
          )
        : null
  );
}

/* Ventana de correccion (se usa desde la planilla de calificaciones). */
export function PanelCorreccion({ aula, actividad, onCerrar, onCambio }) {
  return h(
    Panel,
    { titulo: actividad.titulo, ceja: actividad.tipo === "trabajo" ? "Corregir trabajo" : "Notas de la evaluación", onCerrar, pie: h(Boton, { onClick: onCerrar }, "Listo") },
    h(CuerpoCorreccion, { aula, actividad, onCambio })
  );
}

/* Seccion que se despliega dentro de la tarjeta de la actividad. */
export function SeccionCorreccion({ aula, actividad, onCambio, onCerrar }) {
  return h(
    "div",
    { className: "ap-corr", role: "region", "aria-label": `Corrección de ${actividad.titulo}` },
    h("div", { className: "ap-entre" }, h("h4", null, "Corrección")),
    h(CuerpoCorreccion, { aula, actividad, onCambio, conFiltros: true }),
    h("div", { className: "ap-corr__pie" }, h("span", { className: "ap-mut" }, "Cada fila se guarda sola con «Guardar»."), h(Boton, { chico: true, onClick: onCerrar }, "Cerrar corrección"))
  );
}

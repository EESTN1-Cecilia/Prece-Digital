import React, { useCallback, useEffect, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { LoadingState, ErrorState } from "../../components/common/state-handlers.js";
import { AulaService } from "./aula-service.js";
import { CUENTA_PARA, TIPOS_PREGUNTA, fechaCorta, formatoNota, localAIso, problemaDePregunta } from "./aula-datos.js";
import { Aviso, Boton, Campo, Chip, Icono, Panel, mensajeDeError } from "./aula-componentes.js";
import { SeccionCorreccion } from "./aula-correccion.js";

const ESTADO = { programada: ["Programada", "gris"], abierta: ["Abierta", "ok"], cerrada: ["Cerrada", "indigo"] };
const preguntaNueva = (tipo = "opcion") => ({ tipo, enunciado: "", puntos: "2", respuesta: true, opciones: [{ texto: "", correcta: true }, { texto: "", correcta: false }] });

function EditorPregunta({ pregunta, numero, onCambiar, onQuitar }) {
  const poner = (campo, valor) => onCambiar({ ...pregunta, [campo]: valor });
  const opciones = pregunta.opciones;
  return h(
    "fieldset",
    { className: "ap-pregunta" },
    h(
      "legend",
      { className: "ap-entre" },
      h("b", null, `Pregunta ${numero}`),
      h("button", { type: "button", className: "ap-icono-btn ap-icono-btn--peligro", onClick: onQuitar, title: "Quitar pregunta", "aria-label": `Quitar pregunta ${numero}` }, h(Icono, { nombre: "borrar" }))
    ),
    h(
      "div",
      { className: "ap-form__fila ap-form__fila--pregunta" },
      h(Campo, { etiqueta: "Tipo" }, h("select", { className: "ap-entrada", value: pregunta.tipo, onChange: (e) => poner("tipo", e.target.value) }, TIPOS_PREGUNTA.map((t) => h("option", { key: t.id, value: t.id }, t.titulo)))),
      h(Campo, { etiqueta: "Puntos" }, h("input", { className: "ap-entrada", type: "number", min: 1, max: 100, value: pregunta.puntos, onChange: (e) => poner("puntos", e.target.value) }))
    ),
    h(Campo, { etiqueta: "Enunciado" }, h("textarea", { className: "ap-entrada", rows: 2, value: pregunta.enunciado, maxLength: 2000, onChange: (e) => poner("enunciado", e.target.value) })),
    pregunta.tipo === "opcion"
      ? h(
          "div",
          { className: "ap-opciones", role: "radiogroup", "aria-label": `Opción correcta de la pregunta ${numero}` },
          opciones.map((op, i) =>
            h(
              "div",
              { key: i, className: `ap-opcion${op.correcta ? " is-correcta" : ""}` },
              h("input", { type: "radio", name: `correcta-${numero}`, checked: op.correcta, onChange: () => poner("opciones", opciones.map((o, j) => ({ ...o, correcta: j === i }))), "aria-label": `Marcar opción ${i + 1} como correcta` }),
              h("input", { className: "ap-entrada", placeholder: `Opción ${i + 1}`, value: op.texto, onChange: (e) => poner("opciones", opciones.map((o, j) => (j === i ? { ...o, texto: e.target.value } : o))), "aria-label": `Opción ${i + 1}` }),
              opciones.length > 2 ? h("button", { type: "button", className: "ap-icono-btn", onClick: () => poner("opciones", opciones.filter((_, j) => j !== i)), "aria-label": `Quitar opción ${i + 1}`, title: "Quitar opción" }, h(Icono, { nombre: "cerrar" })) : null
            )
          ),
          opciones.length < 6 ? h(Boton, { chico: true, icono: "mas", onClick: () => poner("opciones", [...opciones, { texto: "", correcta: false }]) }, "Agregar opción") : null
        )
      : pregunta.tipo === "vf"
        ? h(
            "div",
            { className: "ap-fila", role: "radiogroup", "aria-label": "Respuesta correcta" },
            [[true, "Verdadero"], [false, "Falso"]].map(([valor, t]) => h("label", { key: t, className: `ap-check ap-opcion${pregunta.respuesta === valor ? " is-correcta" : ""}` }, h("input", { type: "radio", name: `vf-${numero}`, checked: pregunta.respuesta === valor, onChange: () => poner("respuesta", valor) }), t))
          )
        : h("p", { className: "ap-mut" }, pregunta.tipo === "corta" ? "El alumno escribe una respuesta breve. La corregís vos." : "El alumno desarrolla. La corregís vos con devolución.")
  );
}

function PanelNuevaEvaluacion({ aula, onCerrar, onCreada }) {
  const [datos, setDatos] = useState({ titulo: "", modalidad: "en_linea", fecha: "", duracionMin: "60", cuentaPara: "2c", peso: "1" });
  const [preguntas, setPreguntas] = useState([preguntaNueva()]);
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const poner = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.value }));
  const enLinea = datos.modalidad === "en_linea";
  const puntos = preguntas.reduce((s, p) => s + (Number(p.puntos) || 0), 0);

  const crear = async () => {
    const problema = enLinea ? preguntas.map((p, i) => [i, problemaDePregunta(p)]).find(([, m]) => m) : null;
    if (problema) {
      setError(`Pregunta ${problema[0] + 1}: ${problema[1]}`);
      return;
    }
    setEnviando(true);
    setError(null);
    try {
      await AulaService.crearEvaluacion(aula.id, {
        ...datos,
        fecha: localAIso(datos.fecha),
        duracionMin: datos.duracionMin ? Number(datos.duracionMin) : null,
        peso: Number(datos.peso) || 1,
        preguntas: enLinea ? preguntas.map((p) => ({ tipo: p.tipo, enunciado: p.enunciado, puntos: Number(p.puntos) || 1, respuesta: p.respuesta, opciones: p.tipo === "opcion" ? p.opciones.filter((o) => o.texto.trim()) : undefined })) : []
      });
      onCreada();
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return h(
    Panel,
    {
      titulo: "Nueva evaluación",
      ceja: `${aula.materia} · ${aula.curso}`,
      onCerrar,
      pie: [h("span", { key: "t", className: "ap-mut ap-pie-total" }, enLinea ? `${preguntas.length === 1 ? "1 pregunta" : `${preguntas.length} preguntas`} · ${puntos === 1 ? "1 punto" : `${puntos} puntos`}` : "Presencial: cargás las notas después"), h(Boton, { key: "c", onClick: onCerrar }, "Cancelar"), h(Boton, { key: "g", tono: "primario", onClick: crear, disabled: enviando || !datos.titulo.trim() }, enviando ? "Guardando…" : "Programar evaluación")]
    },
    h(
      "div",
      { className: "ap-form" },
      h(Campo, { etiqueta: "Título" }, h("input", { className: "ap-entrada", value: datos.titulo, maxLength: 200, onChange: poner("titulo") })),
      h(
        "div",
        { className: "ap-form__fila" },
        h(Campo, { etiqueta: "Modalidad" }, h("select", { className: "ap-entrada", value: datos.modalidad, onChange: poner("modalidad") }, h("option", { value: "en_linea" }, "En línea (desde el aula)"), h("option", { value: "presencial" }, "Presencial (en papel)"))),
        h(Campo, { etiqueta: "Fecha y hora" }, h("input", { className: "ap-entrada", type: "datetime-local", value: datos.fecha, onChange: poner("fecha") }))
      ),
      h(
        "div",
        { className: "ap-form__fila ap-form__fila--tres" },
        h(Campo, { etiqueta: "Duración (min)" }, h("input", { className: "ap-entrada", type: "number", min: 5, max: 240, value: datos.duracionMin, onChange: poner("duracionMin") })),
        h(Campo, { etiqueta: "Peso" }, h("input", { className: "ap-entrada", type: "number", min: 1, max: 100, value: datos.peso, onChange: poner("peso") })),
        h(Campo, { etiqueta: "Cuenta para" }, h("select", { className: "ap-entrada", value: datos.cuentaPara, onChange: poner("cuentaPara") }, CUENTA_PARA.map((c) => h("option", { key: c.id, value: c.id }, c.titulo))))
      ),
      enLinea
        ? [
            h("p", { key: "t", className: "ap-tit-sec" }, "Preguntas"),
            ...preguntas.map((p, i) => h(EditorPregunta, { key: i, pregunta: p, numero: i + 1, onCambiar: (nueva) => setPreguntas((ps) => ps.map((x, j) => (j === i ? nueva : x))), onQuitar: () => setPreguntas((ps) => ps.filter((_, j) => j !== i)) })),
            h("div", { key: "a", className: "ap-fila ap-fila--chips" }, TIPOS_PREGUNTA.map((t) => h(Boton, { key: t.id, chico: true, icono: "mas", onClick: () => setPreguntas((ps) => [...ps, preguntaNueva(t.id)]) }, t.titulo)))
          ]
        : null,
      h(Aviso, null, error)
    )
  );
}

function PanelPreguntas({ aula, evaluacion, onCerrar }) {
  const [detalle, setDetalle] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    AulaService.detalleEvaluacion(aula.id, evaluacion.id).then(setDetalle).catch((err) => setError(mensajeDeError(err)));
  }, [aula.id, evaluacion.id]);
  return h(
    Panel,
    { titulo: evaluacion.titulo, ceja: "Preguntas", onCerrar, pie: h(Boton, { onClick: onCerrar }, "Cerrar") },
    h(Aviso, null, error),
    !detalle && !error ? h(LoadingState, null) : null,
    detalle
      ? h(
          "ol",
          { className: "ap-preguntas" },
          detalle.preguntas.map((p) =>
            h(
              "li",
              { key: p.id },
              h("div", { className: "ap-entre" }, h("b", null, p.enunciado), h(Chip, { tono: "gris" }, `${p.puntos} pts`)),
              p.opciones.length ? h("ul", null, p.opciones.map((o, i) => h("li", { key: i, className: o.correcta ? "is-correcta" : "" }, o.correcta ? h(Icono, { nombre: "check", className: "ap-ico ap-ico--chip" }) : null, o.texto))) : h("p", { className: "ap-mut" }, TIPOS_PREGUNTA.find((t) => t.id === p.tipo)?.titulo)
            )
          )
        )
      : null
  );
}

function TarjetaEvaluacion({ evaluacion, aula, onVerPreguntas, onCambio }) {
  const [error, setError] = useState(null);
  const [corrigiendo, setCorrigiendo] = useState(false);
  const [etiqueta, tono] = ESTADO[evaluacion.estado] ?? ESTADO.programada;
  const maximo = Math.max(1, ...evaluacion.distribucion);
  const siguiente = { programada: ["abierta", "Abrir"], abierta: ["cerrada", "Cerrar"], cerrada: ["abierta", "Reabrir"] }[evaluacion.estado];

  const cambiar = async () => {
    try {
      await AulaService.editarEvaluacion(aula.id, evaluacion.id, { estado: siguiente[0] });
      onCambio();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };
  const borrar = async () => {
    if (!window.confirm(`¿Borrar «${evaluacion.titulo}» con sus preguntas y ${evaluacion.calificados} notas?`)) return;
    try {
      await AulaService.borrarEvaluacion(aula.id, evaluacion.id);
      onCambio();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  return h(
    "article",
    { className: "ap-card ap-eval" },
    h(
      "div",
      { className: "ap-eval__info" },
      h("div", { className: "ap-fila ap-fila--chips" }, h(Chip, { tono }, etiqueta), h(Chip, { tono: "violeta" }, evaluacion.modalidad === "en_linea" ? "En línea" : "Presencial"), evaluacion.fecha ? h(Chip, { tono: "gris" }, fechaCorta(evaluacion.fecha)) : null),
      h("h3", null, evaluacion.titulo),
      h("p", { className: "ap-mut" }, [evaluacion.preguntas ? `${evaluacion.preguntas} preguntas · ${evaluacion.puntos} puntos` : null, evaluacion.duracionMin ? `${evaluacion.duracionMin} min` : null, `peso ${evaluacion.peso}`].filter(Boolean).join(" · ")),
      h(
        "div",
        { className: "ap-fila" },
        siguiente ? h(Boton, { chico: true, onClick: cambiar }, siguiente[1]) : null,
        evaluacion.preguntas ? h(Boton, { chico: true, onClick: () => onVerPreguntas(evaluacion) }, "Ver preguntas") : null,
        h("button", { type: "button", className: "ap-icono-btn ap-icono-btn--peligro", onClick: borrar, title: "Borrar evaluación", "aria-label": `Borrar ${evaluacion.titulo}` }, h(Icono, { nombre: "borrar" })),
        h(Boton, { chico: true, tono: "primario", onClick: () => setCorrigiendo((v) => !v), "aria-expanded": corrigiendo }, corrigiendo ? "Cargar notas ▴" : "Cargar notas ▾")
      ),
      h(Aviso, null, error)
    ),
    h(
      "div",
      { className: "ap-eval__resultado" },
      h("div", { className: "ap-entre" }, h("div", null, h("strong", { className: "ap-numero" }, formatoNota(evaluacion.promedio)), h("span", { className: "ap-mut" }, "promedio")), h("div", null, h("strong", { className: "ap-numero" }, `${evaluacion.aprobados}/${evaluacion.calificados}`), h("span", { className: "ap-mut" }, "con 7 o más"))),
      h(
        "div",
        { className: "ap-histograma", role: "img", "aria-label": `Distribución de notas: ${evaluacion.distribucion.map((n, i) => `${n} con ${i + 1}`).join(", ")}` },
        evaluacion.distribucion.map((n, i) => h("div", { key: i, className: i >= 6 ? "is-tea" : "" }, h("i", { style: { height: `${(n / maximo) * 100}%` } }), h("span", null, i + 1)))
      )
    ),
    corrigiendo ? h("div", { className: "ap-eval__corr" }, h(SeccionCorreccion, { aula, actividad: { tipo: "evaluacion", id: evaluacion.id, titulo: evaluacion.titulo }, onCambio, onCerrar: () => setCorrigiendo(false) })) : null
  );
}

export default function EvaluacionesAula({ aula, onCambio }) {
  const [evaluaciones, setEvaluaciones] = useState(null);
  const [error, setError] = useState(null);
  const [nueva, setNueva] = useState(false);
  const [viendo, setViendo] = useState(null);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setEvaluaciones(await AulaService.evaluaciones(aula.id));
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, [aula.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  return h(
    "section",
    { className: "ap-hoja" },
    h(
      "header",
      { className: "ap-cab" },
      h("div", null, h("p", { className: "ap-ceja" }, `${aula.materia} · ${aula.curso}`), h("h1", null, "Evaluaciones"), h("p", { className: "ap-sub" }, "En línea con preguntas desde el aula, o presenciales para cargar la nota. Abrís y cerrás cuando quieras.")),
      h(Boton, { tono: "primario", icono: "mas", onClick: () => setNueva(true) }, "Nueva evaluación")
    ),
    error ? h(ErrorState, { mensaje: error, onRetry: cargar }) : !evaluaciones ? h(LoadingState, null) : evaluaciones.length
      ? h("div", { className: "ap-lista" }, evaluaciones.map((e) => h(TarjetaEvaluacion, { key: e.id, evaluacion: e, aula, onVerPreguntas: setViendo, onCambio: () => { cargar(); onCambio?.(); } })))
      : h("div", { className: "ap-vacio" }, h("strong", null, "Todavía no hay evaluaciones"), h("span", null, "Armá una con preguntas de opción múltiple, verdadero o falso, respuesta corta o desarrollo."), h(Boton, { tono: "primario", icono: "mas", onClick: () => setNueva(true) }, "Nueva evaluación")),
    nueva ? h(PanelNuevaEvaluacion, { aula, onCerrar: () => setNueva(false), onCreada: () => { setNueva(false); cargar(); } }) : null,
    viendo ? h(PanelPreguntas, { aula, evaluacion: viendo, onCerrar: () => setViendo(null) }) : null
  );
}

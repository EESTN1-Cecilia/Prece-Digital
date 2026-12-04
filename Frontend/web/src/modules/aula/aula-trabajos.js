import React, { useCallback, useEffect, useMemo, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { LoadingState, ErrorState } from "../../components/common/state-handlers.js";
import { AulaService } from "./aula-service.js";
import { CUENTA_PARA, fechaCorta, localAIso, vencido } from "./aula-datos.js";
import { Aviso, Boton, Campo, Chip, Icono, Panel, mensajeDeError } from "./aula-componentes.js";
import { PanelCorreccion } from "./aula-correccion.js";
import { EditorTexto, TextoRico } from "./aula-editor.js";
import { CampoAdjuntos, ListaArchivos } from "./aula-adjuntos.js";

const VACIO = { unidad: "", titulo: "", consigna: "", enlace: "", venceEn: "", conNota: true, cuentaPara: "2c", peso: "1" };

function PanelNuevoTrabajo({ aula, unidades, onCerrar, onCreado }) {
  const [datos, setDatos] = useState(VACIO);
  const [archivos, setArchivos] = useState([]);
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const poner = (campo) => (e) => setDatos((d) => ({ ...d, [campo]: e.target.type === "checkbox" ? e.target.checked : e.target.value }));
  const subiendo = archivos.some((a) => a.estado === "subiendo");

  const crear = async () => {
    setEnviando(true);
    setError(null);
    try {
      await AulaService.crearTrabajo(aula.id, { ...datos, enlace: datos.enlace || null, venceEn: localAIso(datos.venceEn), peso: Number(datos.peso) || 1, cuentaPara: datos.conNota ? datos.cuentaPara : "ninguna", archivoIds: archivos.filter((a) => a.estado === "listo").map((a) => a.id) });
      onCreado();
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return h(
    Panel,
    {
      titulo: "Nuevo trabajo",
      ceja: `${aula.materia} · ${aula.curso}`,
      onCerrar,
      pie: [h(Boton, { key: "c", onClick: onCerrar }, "Cancelar"), h(Boton, { key: "p", tono: "primario", onClick: crear, disabled: enviando || subiendo || !datos.titulo.trim() || !datos.consigna }, enviando ? "Publicando…" : subiendo ? "Subiendo archivos…" : `Publicar para ${aula.alumnos} alumnos`)]
    },
    h(
      "div",
      { className: "ap-form" },
      h(Campo, { etiqueta: "Unidad o tema", ayuda: "Agrupa los trabajos en la lista." }, h("input", { className: "ap-entrada", list: "ap-unidades", value: datos.unidad, maxLength: 120, onChange: poner("unidad") }), h("datalist", { id: "ap-unidades" }, unidades.map((u) => h("option", { key: u, value: u })))),
      h(Campo, { etiqueta: "Título" }, h("input", { className: "ap-entrada", value: datos.titulo, maxLength: 200, onChange: poner("titulo") })),
      h("div", { className: "ap-campo" }, h("span", { className: "ap-campo__etq", id: "ap-consigna-etq" }, "Consigna"), h(EditorTexto, { idEtiqueta: "ap-consigna-etq", etiqueta: "Consigna", placeholder: "Qué tienen que hacer, cómo y qué entregan…", alto: 170, onCambio: (html) => setDatos((d) => ({ ...d, consigna: html })) })),
      h(
        "div",
        { className: "ap-campo" },
        h("span", { className: "ap-campo__etq" }, "Material: enlace o archivos (opcional)"),
        h("input", { className: "ap-entrada", type: "url", placeholder: "Enlace a Drive, YouTube o una página (https://…)", "aria-label": "Enlace al material", value: datos.enlace, onChange: poner("enlace") }),
        h(CampoAdjuntos, { aulaId: aula.id, archivos, setArchivos })
      ),
      h(
        "div",
        { className: "ap-form__fila" },
        h(Campo, { etiqueta: "Vence" }, h("input", { className: "ap-entrada", type: "datetime-local", value: datos.venceEn, onChange: poner("venceEn") })),
        h(Campo, { etiqueta: "Peso en el promedio" }, h("input", { className: "ap-entrada", type: "number", min: 1, max: 100, value: datos.peso, disabled: !datos.conNota, onChange: poner("peso") }))
      ),
      h("label", { className: "ap-check" }, h("input", { type: "checkbox", checked: datos.conNota, onChange: poner("conNota") }), "Lleva nota"),
      datos.conNota ? h(Campo, { etiqueta: "Cuenta para" }, h("select", { className: "ap-entrada", value: datos.cuentaPara, onChange: poner("cuentaPara") }, CUENTA_PARA.filter((c) => c.id !== "ninguna").map((c) => h("option", { key: c.id, value: c.id }, c.titulo)))) : null,
      h(Aviso, null, error)
    )
  );
}

function TarjetaTrabajo({ trabajo, aula, onCorregir, onCambio }) {
  const [error, setError] = useState(null);
  const cerrado = trabajo.estado === "cerrado";
  const atrasado = !cerrado && vencido(trabajo.venceEn);
  const entregados = trabajo.entregados + trabajo.tarde;
  const pct = trabajo.alumnos ? Math.round((entregados / trabajo.alumnos) * 100) : 0;

  const cambiarEstado = async () => {
    try {
      await AulaService.editarTrabajo(aula.id, trabajo.id, { estado: cerrado ? "publicado" : "cerrado" });
      onCambio();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };
  const borrar = async () => {
    if (!window.confirm(`¿Borrar «${trabajo.titulo}»? Se pierden sus ${trabajo.corregidos} notas cargadas.`)) return;
    try {
      await AulaService.borrarTrabajo(aula.id, trabajo.id);
      onCambio();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  return h(
    "article",
    { className: `ap-card ap-trabajo${cerrado ? " ap-trabajo--cerrado" : ""}` },
    h(
      "div",
      { className: "ap-entre" },
      h("h3", null, trabajo.titulo),
      h(
        "div",
        { className: "ap-fila ap-fila--chips" },
        trabajo.venceEn ? h(Chip, { tono: atrasado ? "alerta" : "gris" }, h(Icono, { nombre: "reloj", className: "ap-ico ap-ico--chip" }), `Vence ${fechaCorta(trabajo.venceEn)}`) : h(Chip, { tono: "gris" }, "Sin fecha"),
        trabajo.conNota ? h(Chip, { tono: "indigo" }, `Nota · peso ${trabajo.peso}`) : h(Chip, { tono: "gris" }, "Sin nota"),
        cerrado ? h(Chip, { tono: "gris" }, "Cerrado") : null
      )
    ),
    h(TextoRico, { html: trabajo.consigna, className: "ap-post__texto" }),
    trabajo.enlace ? h("a", { className: "ap-archivo", href: trabajo.enlace, target: "_blank", rel: "noopener noreferrer" }, h(Icono, { nombre: "enlace" }), trabajo.enlace) : null,
    h(ListaArchivos, { aulaId: aula.id, archivos: trabajo.archivos }),
    h(
      "div",
      { className: "ap-trabajo__pie" },
      h(
        "div",
        { className: "ap-progreso" },
        h("div", { className: "ap-barra", role: "img", "aria-label": `${entregados} de ${trabajo.alumnos} entregaron` }, h("i", { style: { width: `${pct}%` } })),
        h("span", { className: "ap-mut" }, `${entregados} de ${trabajo.alumnos} entregaron · ${trabajo.corregidos} con nota${trabajo.sinEntregar ? ` · ${trabajo.sinEntregar} sin entregar` : ""}`)
      ),
      h(
        "div",
        { className: "ap-fila" },
        h(Boton, { chico: true, onClick: cambiarEstado }, cerrado ? "Reabrir" : "Cerrar entregas"),
        h("button", { type: "button", className: "ap-icono-btn ap-icono-btn--peligro", onClick: borrar, title: "Borrar trabajo", "aria-label": `Borrar ${trabajo.titulo}` }, h(Icono, { nombre: "borrar" })),
        trabajo.conNota ? h(Boton, { chico: true, tono: "primario", onClick: () => onCorregir(trabajo) }, "Corregir") : null
      )
    ),
    h(Aviso, null, error)
  );
}

export default function TrabajosAula({ aula, onCambio }) {
  const [trabajos, setTrabajos] = useState(null);
  const [error, setError] = useState(null);
  const [nuevo, setNuevo] = useState(false);
  const [corrigiendo, setCorrigiendo] = useState(null);
  const [filtro, setFiltro] = useState("abiertos");

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setTrabajos(await AulaService.trabajos(aula.id));
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, [aula.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const refrescar = () => {
    cargar();
    onCambio?.();
  };
  const unidades = useMemo(() => [...new Set((trabajos ?? []).map((t) => t.unidad).filter(Boolean))], [trabajos]);
  const visibles = (trabajos ?? []).filter((t) => filtro === "todos" || (filtro === "abiertos" ? t.estado === "publicado" : t.estado === "cerrado"));
  const grupos = [...new Set(visibles.map((t) => t.unidad || "Sin unidad"))];
  const abiertos = (trabajos ?? []).filter((t) => t.estado === "publicado").length;

  return h(
    "section",
    { className: "ap-hoja" },
    h(
      "header",
      { className: "ap-cab" },
      h("div", null, h("p", { className: "ap-ceja" }, `${aula.materia} · ${aula.curso}`), h("h1", null, "Trabajos"), h("p", { className: "ap-sub" }, "Consignas con fecha, entrega y corrección. Los que llevan nota suman al promedio con el peso que elegís.")),
      h(Boton, { tono: "primario", icono: "mas", onClick: () => setNuevo(true) }, "Nuevo trabajo")
    ),
    h(
      "div",
      { className: "ap-filtros", role: "tablist" },
      [["abiertos", `Abiertos ${abiertos}`], ["cerrados", `Cerrados ${(trabajos?.length ?? 0) - abiertos}`], ["todos", "Todos"]].map(([id, t]) => h("button", { key: id, type: "button", role: "tab", "aria-selected": filtro === id, className: filtro === id ? "is-on" : "", onClick: () => setFiltro(id) }, t))
    ),
    error ? h(ErrorState, { mensaje: error, onRetry: cargar }) : !trabajos ? h(LoadingState, null) : visibles.length
      ? grupos.map((grupo) => h("div", { key: grupo, className: "ap-unidad" }, h("p", { className: "ap-tit-sec" }, grupo), h("div", { className: "ap-lista" }, visibles.filter((t) => (t.unidad || "Sin unidad") === grupo).map((t) => h(TarjetaTrabajo, { key: t.id, trabajo: t, aula, onCorregir: setCorrigiendo, onCambio: refrescar })))))
      : h("div", { className: "ap-vacio" }, h("strong", null, filtro === "abiertos" ? "No hay trabajos abiertos" : "No hay trabajos acá"), h("span", null, "Publicá uno con «Nuevo trabajo»: llega a todo el curso con su fecha de entrega."), h(Boton, { tono: "primario", icono: "mas", onClick: () => setNuevo(true) }, "Nuevo trabajo")),
    nuevo ? h(PanelNuevoTrabajo, { aula, unidades, onCerrar: () => setNuevo(false), onCreado: () => { setNuevo(false); setFiltro("abiertos"); refrescar(); } }) : null,
    corrigiendo ? h(PanelCorreccion, { aula, actividad: { tipo: "trabajo", id: corrigiendo.id, titulo: corrigiendo.titulo }, onCerrar: () => setCorrigiendo(null), onCambio: cargar }) : null
  );
}

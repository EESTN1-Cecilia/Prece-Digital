import React, { useCallback, useEffect, useMemo, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { LoadingState, ErrorState } from "../../components/common/state-handlers.js";
import { AulaService } from "./aula-service.js";
import { TIPOS_PUBLICACION, fechaCorta } from "./aula-datos.js";
import { Aviso, Avatar, Boton, Chip, Icono, mensajeDeError } from "./aula-componentes.js";

const TONO = { anuncio: "indigo", recordatorio: "aviso", pregunta: "violeta", material: "verde" };
const VACIO = { tipo: "anuncio", titulo: "", texto: "", enlace: "", fijada: false, opciones: ["", ""] };

function Redactor({ aula, onPublicada }) {
  const [datos, setDatos] = useState(VACIO);
  const [abierto, setAbierto] = useState(false);
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const poner = (campo, valor) => setDatos((d) => ({ ...d, [campo]: valor }));

  const publicar = async () => {
    setEnviando(true);
    setError(null);
    try {
      const cuerpo = { tipo: datos.tipo, titulo: datos.titulo, texto: datos.texto, enlace: datos.enlace || null, fijada: datos.fijada };
      if (datos.tipo === "pregunta") cuerpo.opciones = datos.opciones.filter((o) => o.trim());
      await AulaService.publicar(aula.id, cuerpo);
      setDatos(VACIO);
      setAbierto(false);
      onPublicada();
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return h(
    "div",
    { className: "ap-card ap-redactor" },
    h(
      "div",
      { className: "ap-fila" },
      h(Avatar, { texto: aula.docente }),
      h("textarea", {
        className: "ap-entrada ap-redactor__texto",
        rows: abierto ? 3 : 1,
        placeholder: `Escribí algo para ${aula.curso}…`,
        "aria-label": "Texto de la publicación",
        value: datos.texto,
        onFocus: () => setAbierto(true),
        onChange: (e) => poner("texto", e.target.value)
      })
    ),
    abierto
      ? h(
          "div",
          { className: "ap-redactor__extra" },
          h("input", { className: "ap-entrada", placeholder: "Título (opcional)", "aria-label": "Título", value: datos.titulo, maxLength: 200, onChange: (e) => poner("titulo", e.target.value) }),
          datos.tipo === "pregunta"
            ? h(
                "div",
                { className: "ap-opciones" },
                datos.opciones.map((op, i) =>
                  h("input", { key: i, className: "ap-entrada", placeholder: `Opción ${i + 1}`, "aria-label": `Opción ${i + 1}`, value: op, onChange: (e) => poner("opciones", datos.opciones.map((o, j) => (j === i ? e.target.value : o))) })
                ),
                datos.opciones.length < 6 ? h(Boton, { chico: true, icono: "mas", onClick: () => poner("opciones", [...datos.opciones, ""]) }, "Agregar opción") : null
              )
            : h("input", { className: "ap-entrada", placeholder: "Enlace a un archivo o video (opcional)", "aria-label": "Enlace", value: datos.enlace, onChange: (e) => poner("enlace", e.target.value) })
        )
      : null,
    h(
      "div",
      { className: "ap-redactor__pie" },
      h(
        "div",
        { className: "ap-fila ap-fila--chips", role: "radiogroup", "aria-label": "Tipo de publicación" },
        TIPOS_PUBLICACION.map((t) =>
          h("button", { key: t.id, type: "button", role: "radio", "aria-checked": datos.tipo === t.id, className: `ap-tipo ap-tipo--${TONO[t.id]}${datos.tipo === t.id ? " is-on" : ""}`, onClick: () => { poner("tipo", t.id); setAbierto(true); } }, t.titulo)
        )
      ),
      h(
        "div",
        { className: "ap-fila" },
        h("label", { className: "ap-check" }, h("input", { type: "checkbox", checked: datos.fijada, onChange: (e) => poner("fijada", e.target.checked) }), "Fijar arriba"),
        h(Boton, { tono: "primario", onClick: publicar, disabled: enviando || !datos.texto.trim() }, enviando ? "Publicando…" : `Publicar para ${aula.alumnos} alumnos`)
      )
    ),
    h(Aviso, null, error)
  );
}

function Publicacion({ publicacion, aula, onCambio }) {
  const [error, setError] = useState(null);
  const tipo = TIPOS_PUBLICACION.find((t) => t.id === publicacion.tipo);

  const fijar = async () => {
    try {
      await AulaService.editarPublicacion(aula.id, publicacion.id, { fijada: !publicacion.fijada });
      onCambio();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };
  const borrar = async () => {
    if (!window.confirm(`¿Borrar la publicación "${publicacion.titulo || publicacion.texto.slice(0, 40)}"? Los alumnos dejan de verla.`)) return;
    try {
      await AulaService.borrarPublicacion(aula.id, publicacion.id);
      onCambio();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  return h(
    "article",
    { className: `ap-card ap-post ap-post--${TONO[publicacion.tipo]}${publicacion.fijada ? " ap-post--fijada" : ""}` },
    h(
      "header",
      { className: "ap-entre" },
      h("div", { className: "ap-fila" }, h(Avatar, { texto: aula.docente }), h("div", null, h("b", null, aula.docente), h("small", { className: "ap-mut" }, fechaCorta(publicacion.creadoEn) ?? ""))),
      h(
        "div",
        { className: "ap-fila" },
        publicacion.fijada ? h(Chip, { tono: "aviso" }, "Fijado") : null,
        h(Chip, { tono: TONO[publicacion.tipo] }, tipo?.ceja ?? publicacion.tipo),
        h("button", { type: "button", className: "ap-icono-btn", onClick: fijar, title: publicacion.fijada ? "Desfijar" : "Fijar arriba", "aria-label": publicacion.fijada ? "Desfijar" : "Fijar arriba" }, h(Icono, { nombre: "pin" })),
        h("button", { type: "button", className: "ap-icono-btn ap-icono-btn--peligro", onClick: borrar, title: "Borrar publicación", "aria-label": "Borrar publicación" }, h(Icono, { nombre: "borrar" }))
      )
    ),
    publicacion.titulo ? h("h3", null, publicacion.titulo) : null,
    h("p", { className: "ap-post__texto" }, publicacion.texto),
    publicacion.opciones?.length ? h("ul", { className: "ap-encuesta" }, publicacion.opciones.map((o, i) => h("li", { key: i }, o))) : null,
    publicacion.enlace ? h("a", { className: "ap-archivo", href: publicacion.enlace, target: "_blank", rel: "noopener noreferrer" }, h(Icono, { nombre: "enlace" }), publicacion.enlace) : null,
    h(Aviso, null, error)
  );
}

export default function MuroAula({ aula }) {
  const [publicaciones, setPublicaciones] = useState(null);
  const [error, setError] = useState(null);
  const [filtro, setFiltro] = useState("todo");

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setPublicaciones(await AulaService.muro(aula.id));
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, [aula.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const visibles = useMemo(() => (publicaciones ?? []).filter((p) => filtro === "todo" || (filtro === "fijados" ? p.fijada : p.tipo === filtro)), [publicaciones, filtro]);
  const filtros = [["todo", "Todo"], ["anuncio", "Anuncios"], ["recordatorio", "Recordatorios"], ["pregunta", "Preguntas"], ["material", "Material"], ["fijados", "Fijados"]];

  return h(
    "section",
    { className: "ap-hoja" },
    h(
      "header",
      { className: "ap-cab" },
      h("div", null, h("p", { className: "ap-ceja" }, `${aula.materia} · ${aula.curso}`), h("h1", null, "Muro del aula"), h("p", { className: "ap-sub" }, `Lo que publicás llega a los ${aula.alumnos} alumnos del curso.`)),
      h(Chip, { tono: "celeste" }, `${aula.alumnos} alumnos`)
    ),
    h(Redactor, { aula, onPublicada: cargar }),
    h("div", { className: "ap-filtros", role: "tablist", "aria-label": "Filtrar el muro" }, filtros.map(([id, texto]) => h("button", { key: id, type: "button", role: "tab", "aria-selected": filtro === id, className: filtro === id ? "is-on" : "", onClick: () => setFiltro(id) }, texto))),
    error ? h(ErrorState, { mensaje: error, onRetry: cargar }) : !publicaciones ? h(LoadingState, null) : visibles.length
      ? h("div", { className: "ap-lista" }, visibles.map((p) => h(Publicacion, { key: p.id, publicacion: p, aula, onCambio: cargar })))
      : h("div", { className: "ap-vacio" }, h("strong", null, filtro === "todo" ? "El muro está vacío" : "No hay publicaciones con ese filtro"), h("span", null, filtro === "todo" ? "Escribí un anuncio arriba para empezar. Los alumnos lo ven en la web y en la app." : "Probá con «Todo»."))
  );
}

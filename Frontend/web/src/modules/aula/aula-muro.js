import React, { useCallback, useEffect, useMemo, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { LoadingState, ErrorState } from "../../components/common/state-handlers.js";
import { AulaService } from "./aula-service.js";
import { TIPOS_PUBLICACION, agruparPorTipo, textoPlano, aplicarOrden, fechaCorta, ordenTrasMover, ordenTrasSoltar, ordenarMuro, textoParaFecha } from "./aula-datos.js";
import { Aviso, Avatar, Boton, Chip, Icono, Panel, mensajeDeError } from "./aula-componentes.js";
import { EditorTexto, TextoRico } from "./aula-editor.js";
import { CampoAdjuntos, ListaArchivos } from "./aula-adjuntos.js";
import { Encabezado, PanelEncabezado, encabezadoDe, useTrabajosParaEncabezado } from "./aula-encabezado.js";

const TONO = { anuncio: "indigo", recordatorio: "aviso", pregunta: "violeta", material: "verde" };
const TITULO_SECCION = { anuncio: "Anuncios", recordatorio: "Recordatorios", pregunta: "Preguntas", material: "Material" };
const VACIO = { tipo: "anuncio", titulo: "", texto: "", enlace: "", paraFecha: "", fijada: false, opciones: ["", ""] };

function Redactor({ aula, onPublicada }) {
  const [datos, setDatos] = useState(VACIO);
  const [archivos, setArchivos] = useState([]);
  const [version, setVersion] = useState(0);
  const [error, setError] = useState(null);
  const [enviando, setEnviando] = useState(false);
  const poner = (campo, valor) => setDatos((d) => ({ ...d, [campo]: valor }));
  const subiendo = archivos.some((a) => a.estado === "subiendo");

  const publicar = async () => {
    setEnviando(true);
    setError(null);
    try {
      const cuerpo = { tipo: datos.tipo, titulo: datos.titulo, texto: datos.texto, enlace: datos.enlace || null, fijada: datos.fijada, archivoIds: archivos.filter((a) => a.estado === "listo").map((a) => a.id) };
      if (datos.tipo === "recordatorio" && datos.paraFecha) cuerpo.paraFecha = datos.paraFecha;
      if (datos.tipo === "pregunta") cuerpo.opciones = datos.opciones.filter((o) => o.trim());
      await AulaService.publicar(aula.id, cuerpo);
      setDatos(VACIO);
      setArchivos([]);
      setVersion((v) => v + 1);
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
      { className: "ap-fila ap-redactor__cuerpo" },
      h(Avatar, { texto: aula.docente }),
      h(
        "div",
        { className: "ap-redactor__campos" },
        h("input", { className: "ap-entrada", placeholder: "Título (opcional)", "aria-label": "Título", value: datos.titulo, maxLength: 200, onChange: (e) => poner("titulo", e.target.value) }),
        h(EditorTexto, { key: version, etiqueta: "Texto de la publicación", placeholder: `Escribí algo para ${aula.curso}…`, alto: 120, onCambio: (html) => poner("texto", html) }),
        datos.tipo === "recordatorio"
          ? h("label", { className: "ap-para" }, h("span", null, "Para el día (opcional)"), h("input", { className: "ap-entrada", type: "date", value: datos.paraFecha, onChange: (e) => poner("paraFecha", e.target.value) }))
          : null,
        datos.tipo === "pregunta"
          ? h(
              "div",
              { className: "ap-opciones" },
              h("p", { className: "ap-tit-sec" }, "Opciones de la pregunta"),
              datos.opciones.map((op, i) =>
                h("input", { key: i, className: "ap-entrada", placeholder: `Opción ${i + 1}`, "aria-label": `Opción ${i + 1}`, value: op, onChange: (e) => poner("opciones", datos.opciones.map((o, j) => (j === i ? e.target.value : o))) })
              ),
              datos.opciones.length < 6 ? h(Boton, { chico: true, icono: "mas", onClick: () => poner("opciones", [...datos.opciones, ""]) }, "Agregar opción") : null
            )
          : null,
        h(
          "div",
          { className: "ap-material" },
          h("p", { className: "ap-tit-sec" }, "Material: enlace o archivos (opcional)"),
          h("input", { className: "ap-entrada", type: "url", placeholder: "Enlace a Drive, YouTube o una página (https://…)", "aria-label": "Enlace", value: datos.enlace, onChange: (e) => poner("enlace", e.target.value) }),
          h(CampoAdjuntos, { aulaId: aula.id, archivos, setArchivos })
        )
      )
    ),
    h(
      "div",
      { className: "ap-redactor__pie" },
      h(
        "div",
        { className: "ap-fila ap-fila--chips", role: "radiogroup", "aria-label": "Tipo de publicación" },
        TIPOS_PUBLICACION.map((t) =>
          h("button", { key: t.id, type: "button", role: "radio", "aria-checked": datos.tipo === t.id, className: `ap-tipo ap-tipo--${TONO[t.id]}${datos.tipo === t.id ? " is-on" : ""}`, onClick: () => poner("tipo", t.id) }, h(Icono, { nombre: t.id }), t.titulo)
        )
      ),
      h(
        "div",
        { className: "ap-fila" },
        h("label", { className: "ap-check" }, h("input", { type: "checkbox", checked: datos.fijada, onChange: (e) => poner("fijada", e.target.checked) }), "Fijar arriba"),
        h(Boton, { tono: "primario", onClick: publicar, disabled: enviando || subiendo || !datos.texto }, enviando ? "Publicando…" : subiendo ? "Subiendo archivos…" : `Publicar para ${aula.alumnos} alumnos`)
      )
    ),
    h(Aviso, null, error)
  );
}

/* Editor de una publicacion ya hecha: mismo editor, con los datos cargados. */
function EdicionPublicacion({ publicacion, aula, onGuardada, onCancelar }) {
  const [datos, setDatos] = useState({ titulo: publicacion.titulo ?? "", texto: publicacion.texto, enlace: publicacion.enlace ?? "", paraFecha: publicacion.paraFecha ?? "" });
  const [error, setError] = useState(null);
  const [guardando, setGuardando] = useState(false);
  const poner = (campo, valor) => setDatos((d) => ({ ...d, [campo]: valor }));
  const guardar = async () => {
    setGuardando(true);
    setError(null);
    try {
      const cambios = { titulo: datos.titulo, texto: datos.texto, enlace: datos.enlace || null };
      if (publicacion.tipo === "recordatorio") cambios.paraFecha = datos.paraFecha || null;
      await AulaService.editarPublicacion(aula.id, publicacion.id, cambios);
      onGuardada();
    } catch (err) {
      setError(mensajeDeError(err));
      setGuardando(false);
    }
  };
  return h(
    "div",
    { className: "ap-edicion" },
    h("input", { className: "ap-entrada", placeholder: "Título (opcional)", "aria-label": "Título", value: datos.titulo, maxLength: 200, onChange: (e) => poner("titulo", e.target.value) }),
    h(EditorTexto, { etiqueta: "Texto de la publicación", valorInicial: publicacion.texto, alto: 120, onCambio: (html) => poner("texto", html) }),
    publicacion.tipo === "recordatorio" ? h("label", { className: "ap-para" }, h("span", null, "Para el día (opcional)"), h("input", { className: "ap-entrada", type: "date", value: datos.paraFecha, onChange: (e) => poner("paraFecha", e.target.value) })) : null,
    h("input", { className: "ap-entrada", type: "url", placeholder: "Enlace (opcional)", "aria-label": "Enlace", value: datos.enlace, onChange: (e) => poner("enlace", e.target.value) }),
    h(Aviso, null, error),
    h("div", { className: "ap-fila ap-edicion__pie" }, h(Boton, { onClick: onCancelar }, "Cancelar"), h(Boton, { tono: "primario", onClick: guardar, disabled: guardando || !datos.texto }, guardando ? "Guardando…" : "Guardar cambios"))
  );
}

function Publicacion({ publicacion, aula, onCambio, soloLectura = false, puedeSubir = false, puedeBajar = false, onMover, arrastre }) {
  const [error, setError] = useState(null);
  const [editando, setEditando] = useState(false);
  const tipo = TIPOS_PUBLICACION.find((t) => t.id === publicacion.tipo);
  const tono = TONO[publicacion.tipo];

  const fijar = async () => {
    try {
      await AulaService.editarPublicacion(aula.id, publicacion.id, { fijada: !publicacion.fijada });
      onCambio();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };
  const borrar = async () => {
    if (!window.confirm(`¿Borrar la publicación "${publicacion.titulo || publicacion.texto.replace(/<[^>]*>/g, " ").trim().slice(0, 40)}"? Los alumnos dejan de verla.`)) return;
    try {
      await AulaService.borrarPublicacion(aula.id, publicacion.id);
      onCambio();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };
  const para = textoParaFecha(publicacion.paraFecha);
  const boton = (props, nombre) => h("button", { type: "button", className: `ap-icono-btn${props.peligro ? " ap-icono-btn--peligro" : ""}`, onClick: props.onClick, disabled: props.disabled, title: props.titulo, "aria-label": props.titulo }, h(Icono, { nombre }));

  return h(
    "article",
    { className: `ap-card ap-post ap-post--${tono} ap-post--t-${publicacion.tipo}${publicacion.fijada ? " ap-post--fijada" : ""}`, ...(arrastre ?? {}) },
    publicacion.tipo === "anuncio" || publicacion.tipo === "recordatorio"
      ? h("div", { className: `ap-banda ap-banda--${publicacion.tipo}` }, h(Icono, { nombre: publicacion.tipo }), h("strong", null, publicacion.tipo === "anuncio" ? "ANUNCIO" : "RECORDATORIO"), para ? h("span", { className: "ap-banda__para" }, para) : null)
      : null,
    h(
      "header",
      { className: "ap-entre" },
      h("div", { className: "ap-fila" }, soloLectura ? null : h("span", { className: "ap-agarre", title: "Arrastrá para reordenar", "aria-hidden": "true" }, h(Icono, { nombre: "agarre" })), h(Avatar, { texto: aula.docente }), h("div", null, h("b", null, aula.docente), h("small", { className: "ap-mut" }, fechaCorta(publicacion.creadoEn) ?? "", publicacion.editadoEn ? ` · Editado ${fechaCorta(publicacion.editadoEn)}` : ""))),
      h(
        "div",
        { className: "ap-fila" },
        publicacion.fijada ? h(Chip, { tono: "aviso" }, "Fijado") : null,
        publicacion.tipo === "pregunta" || publicacion.tipo === "material" ? h(Chip, { tono }, tipo?.ceja ?? publicacion.tipo) : null,
        soloLectura
          ? null
          : [
              boton({ titulo: "Subir en el muro", onClick: () => onMover(-1), disabled: !puedeSubir }, "arriba"),
              boton({ titulo: "Bajar en el muro", onClick: () => onMover(1), disabled: !puedeBajar }, "abajo"),
              boton({ titulo: "Editar publicación", onClick: () => setEditando(true) }, "editar"),
              boton({ titulo: publicacion.fijada ? "Desfijar" : "Fijar arriba", onClick: fijar }, "pin"),
              boton({ titulo: "Borrar publicación", onClick: borrar, peligro: true }, "borrar")
            ].map((b, i) => React.cloneElement(b, { key: i }))
      )
    ),
    editando
      ? h(EdicionPublicacion, { publicacion, aula, onGuardada: () => { setEditando(false); onCambio(); }, onCancelar: () => setEditando(false) })
      : [
          publicacion.titulo ? h("h3", { key: "t" }, publicacion.titulo) : null,
          h(TextoRico, { key: "x", html: publicacion.texto, className: "ap-post__texto" }),
          publicacion.opciones?.length ? h("ul", { key: "o", className: "ap-encuesta" }, publicacion.opciones.map((o, i) => h("li", { key: i }, o))) : null,
          publicacion.enlace ? h("a", { key: "e", className: "ap-archivo", href: publicacion.enlace, target: "_blank", rel: "noopener noreferrer" }, h(Icono, { nombre: "enlace" }), publicacion.enlace) : null,
          h(ListaArchivos, { key: "a", aulaId: aula.id, archivos: publicacion.archivos })
        ],
    h(Aviso, null, error)
  );
}

/* Tarjeta compacta de la vista «Por categorias»: vista previa corta; al tocarla se abre la publicacion entera. */
function TarjetaCompacta({ publicacion, puedeSubir, puedeBajar, onMover, onAbrir, arrastre }) {
  const tono = TONO[publicacion.tipo];
  const tipo = TIPOS_PUBLICACION.find((t) => t.id === publicacion.tipo);
  const para = textoParaFecha(publicacion.paraFecha);
  const previa = textoPlano(publicacion.texto);
  const parar = (accion) => (e) => {
    e.stopPropagation();
    accion();
  };
  const boton = (titulo, nombre, accion, deshabilitado) => h("button", { type: "button", className: "ap-icono-btn", title: titulo, "aria-label": titulo, disabled: deshabilitado, onClick: parar(accion) }, h(Icono, { nombre }));
  return h(
    "article",
    { className: `ap-mini ap-mini--${tono}${publicacion.fijada ? " ap-mini--fijada" : ""}`, ...(arrastre ?? {}) },
    h(
      "button",
      { type: "button", className: "ap-mini__abrir", onClick: onAbrir, "aria-label": `Abrir ${publicacion.titulo || tipo?.ceja}` },
      h("span", { className: `ap-mini__banda ap-mini__banda--${tono}` }, h(Icono, { nombre: publicacion.tipo }), h("strong", null, (tipo?.ceja ?? publicacion.tipo).toUpperCase()), publicacion.fijada ? h("span", { className: "ap-mini__fijo" }, h(Icono, { nombre: "pin" })) : null, para ? h("span", { className: "ap-banda__para" }, para) : null),
      h("span", { className: "ap-mini__cuerpo" }, publicacion.titulo ? h("h3", null, publicacion.titulo) : null, h("span", { className: "ap-mini__texto" }, previa || "Sin texto"))
    ),
    h(
      "footer",
      { className: "ap-mini__pie" },
      h("small", { className: "ap-mut" }, fechaCorta(publicacion.creadoEn) ?? "", publicacion.editadoEn ? " · Editado" : ""),
      h("span", { className: "ap-fila" }, boton("Subir en el muro", "arriba", () => onMover(-1), !puedeSubir), boton("Bajar en el muro", "abajo", () => onMover(1), !puedeBajar))
    )
  );
}

export default function MuroAula({ aula, onCambio, alumno = false, onAlumno }) {
  const [publicaciones, setPublicaciones] = useState(null);
  const [error, setError] = useState(null);
  const [filtro, setFiltro] = useState("todo");
  const [vista, setVista] = useState("lista");
  const [cerradas, setCerradas] = useState([]);
  const [personalizando, setPersonalizando] = useState(false);
  const [arrastrada, setArrastrada] = useState(null);
  const [abierta, setAbierta] = useState(null);
  const [aviso, setAviso] = useState(null);
  const encabezado = encabezadoDe(aula);
  const trabajos = useTrabajosParaEncabezado(aula.id, encabezado.mostrar.vencimiento || personalizando);

  const cargar = useCallback(async () => {
    setError(null);
    try {
      setPublicaciones(ordenarMuro(await AulaService.muro(aula.id)));
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, [aula.id]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const visibles = useMemo(() => (publicaciones ?? []).filter((p) => filtro === "todo" || (filtro === "fijados" ? p.fijada : p.tipo === filtro)), [publicaciones, filtro]);
  const filtros = [["todo", "Todo"], ["anuncio", "Anuncios"], ["recordatorio", "Recordatorios"], ["pregunta", "Preguntas"], ["material", "Material"], ["fijados", "Fijados"]];

  /* Se ve al instante y se guarda; si falla, se vuelve a lo que dice el servidor. */
  const reordenar = async (ids) => {
    if (!ids) return;
    setAviso(null);
    setPublicaciones((lista) => ordenarMuro(aplicarOrden(lista, ids)));
    try {
      await AulaService.ordenarMuro(aula.id, ids);
    } catch (err) {
      setAviso(mensajeDeError(err));
      cargar();
    }
  };
  const mover = (id, delta, grupo) => reordenar(ordenTrasMover(publicaciones, grupo, id, delta));

  const propiedadesDe = (p, grupo) => {
    const indice = grupo.filter((x) => Boolean(x.fijada) === Boolean(p.fijada));
    const posicion = indice.findIndex((x) => x.id === p.id);
    return {
      publicacion: p,
      puedeSubir: posicion > 0,
      puedeBajar: posicion < indice.length - 1,
      onMover: (delta) => mover(p.id, delta, grupo),
      arrastre: {
        draggable: true,
        onDragStart: (e) => { setArrastrada(p.id); e.dataTransfer.effectAllowed = "move"; e.dataTransfer.setData("text/plain", String(p.id)); },
        onDragEnd: () => setArrastrada(null),
        onDragOver: (e) => { if (arrastrada && arrastrada !== p.id) e.preventDefault(); },
        onDrop: (e) => { e.preventDefault(); const origen = arrastrada; setArrastrada(null); if (origen) reordenar(ordenTrasSoltar(publicaciones, grupo, origen, p.id)); }
      }
    };
  };
  const tarjeta = (p, grupo) => h(Publicacion, { key: p.id, aula, onCambio: cargar, ...propiedadesDe(p, grupo) });
  const mini = (p, grupo) => h(TarjetaCompacta, { key: p.id, onAbrir: () => setAbierta(p.id), ...propiedadesDe(p, grupo) });

  const vacio = h("div", { className: "ap-vacio" }, h("strong", null, filtro === "todo" ? "El muro está vacío" : "No hay publicaciones con ese filtro"), h("span", null, filtro === "todo" ? "Escribí un anuncio arriba para empezar. Los alumnos lo ven en la web y en la app." : "Probá con «Todo»."));

  const contenido = () => {
    if (error) return h(ErrorState, { mensaje: error, onRetry: cargar });
    if (!publicaciones) return h(LoadingState, null);
    if (!visibles.length) return vacio;
    if (alumno) return h("div", { className: "ap-lista" }, visibles.map((p) => h(Publicacion, { key: p.id, publicacion: p, aula, onCambio: cargar, soloLectura: true })));
    if (vista === "lista") return h("div", { className: "ap-lista" }, visibles.map((p) => tarjeta(p, visibles)));
    return h(
      "div",
      { className: "ap-secciones" },
      agruparPorTipo(visibles).map(({ tipo, items }) => {
        const cerrada = cerradas.includes(tipo.id);
        return h(
          "section",
          { key: tipo.id, className: `ap-seccion ap-seccion--${TONO[tipo.id]}` },
          h("button", { type: "button", className: "ap-seccion__cab", "aria-expanded": !cerrada, onClick: () => setCerradas((c) => (cerrada ? c.filter((x) => x !== tipo.id) : [...c, tipo.id])) }, h(Icono, { nombre: tipo.id }), h("strong", null, TITULO_SECCION[tipo.id]), h("span", { className: "ap-seccion__n" }, items.length), h("span", { className: `ap-seccion__flecha${cerrada ? " is-cerrada" : ""}` }, h(Icono, { nombre: "plegar" }))),
          cerrada ? null : h("div", { className: "ap-minis" }, items.map((p) => mini(p, items)))
        );
      })
    );
  };

  return h(
    "section",
    { className: `ap-hoja${alumno ? " ap-hoja--alumno" : ""}` },
    alumno ? h("div", { className: "ap-cinta" }, h("span", null, "VISTA DEL ALUMNO · SOLO LECTURA"), h(Boton, { chico: true, onClick: () => onAlumno?.(false) }, "Salir")) : null,
    h(Encabezado, { aula, encabezado, trabajos, grande: alumno }),
    alumno
      ? null
      : h(
          "div",
          { className: "ap-fila ap-herramientas" },
          h(Boton, { chico: true, icono: "editar", onClick: () => setPersonalizando(true) }, "Personalizar encabezado")
        ),
    alumno ? null : h(Redactor, { aula, onPublicada: cargar }),
    h(
      "div",
      { className: "ap-fila ap-barra-muro" },
      h("div", { className: "ap-filtros", role: "tablist", "aria-label": "Filtrar el muro" }, filtros.map(([id, texto]) => h("button", { key: id, type: "button", role: "tab", "aria-selected": filtro === id, className: filtro === id ? "is-on" : "", onClick: () => setFiltro(id) }, texto))),
      alumno
        ? null
        : h(
            "div",
            { className: "ap-seg", role: "group", "aria-label": "Cómo ordenar el muro" },
            h("button", { type: "button", "aria-pressed": vista === "lista", "aria-label": "Lista", title: "Lista", className: `ap-seg__icono${vista === "lista" ? " is-on" : ""}`, onClick: () => setVista("lista") }, h(Icono, { nombre: "lista" })),
            h("button", { type: "button", "aria-pressed": vista === "categorias", "aria-label": "Por categorías", title: "Por categorías", className: `ap-seg__icono${vista === "categorias" ? " is-on" : ""}`, onClick: () => setVista("categorias") }, h(Icono, { nombre: "categorias" }))
          )
    ),
    h(Aviso, null, aviso),
    contenido(),
    abierta && (publicaciones ?? []).some((p) => p.id === abierta)
      ? h(Panel, { titulo: "Publicación", ceja: aula.materia, onCerrar: () => setAbierta(null) }, h(Publicacion, { publicacion: publicaciones.find((p) => p.id === abierta), aula, onCambio: cargar, soloLectura: alumno, onMover: () => {} }))
      : null,
    personalizando
      ? h(PanelEncabezado, { aula, encabezado, trabajos, onCerrar: () => setPersonalizando(false), onGuardado: () => { setPersonalizando(false); onCambio?.(); } })
      : null
  );
}

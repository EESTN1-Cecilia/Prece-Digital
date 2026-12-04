import React, { useCallback, useEffect, useRef, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { htmlSeguro, textoVisible } from "../../../../../Shared/src/html-seguro.mjs";

/* Editor de texto con formato de Aula Prece (muro y consignas).

   Usa un area editable del navegador con los comandos de formato nativos. Lo que se
   pega o se escribe se limpia con html-seguro (el mismo limpiador que usa el
   servidor), asi solo quedan los formatos de esta barra. No es controlado: para
   vaciarlo despues de publicar, el padre le cambia la `key`. */

export const COLORES_TEXTO = ["#141826", "#404d94", "#2a4a8b", "#0f766e", "#1f7a4d", "#6b3fa0", "#b3261e", "#c2410c", "#8a5a00", "#475467", "#98a2b3"];
export const COLORES_RESALTADO = ["#fde68a", "#bbf7d0", "#bae6fd", "#fbcfe8", "#ddd6fe"];
const INTERLINEADOS = [["1", "Simple", "1,0"], ["1.5", "Normal", "1,5"], ["1.8", "Amplio", "1,8"], ["2", "Doble", "2,0"]];
const BLOQUES = "p, h3, h4, li, blockquote, div";

const TRAZOS = {
  ul: "M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01",
  ol: "M10 6h10M10 12h10M10 18h10M4 5h2v4M4 13.5c.5-1 2.5-1 2.5.3 0 1-2.5 2-2.5 3.2h2.6",
  cita: "M6 10h4v4c0 2-1 3-3 4M14 10h4v4c0 2-1 3-3 4",
  enlace: "M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1",
  izq: "M4 6h16M4 10h10M4 14h16M4 18h10",
  centro: "M4 6h16M7 10h10M4 14h16M7 18h10",
  der: "M4 6h16M10 10h10M4 14h16M10 18h10",
  just: "M4 6h16M4 10h16M4 14h16M4 18h16",
  interlineado: "M11 6h10M11 12h10M11 18h10M5 4v16M3 6l2-2 2 2M3 18l2 2 2-2",
  resaltar: "M9 11l-4 4v3h3l4-4M9 11l6-6 4 4-6 6M9 11l4 4",
  deshacer: "M9 14L4 9l5-5M4 9h10a6 6 0 010 12h-2",
  rehacer: "M15 14l5-5-5-5M20 9H10a6 6 0 000 12h2",
  limpiar: "M6 5h12M12 5l-3 14M4 20L20 4"
};

function Trazo({ nombre }) {
  return h("svg", { className: "ap-ed__ico", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" }, h("path", { d: TRAZOS[nombre] }));
}

function comando(nombre, valor = null) {
  try {
    document.execCommand(nombre, false, valor);
  } catch {
    /* Navegadores sin el comando: no hace nada. */
  }
}

function estado(nombre) {
  try {
    return document.queryCommandState(nombre);
  } catch {
    return false;
  }
}

/* Boton de la barra: onMouseDown evita que el area editable pierda la seleccion. */
function BotonBarra({ titulo, activo = false, onAccion, children, ancho = false }) {
  return h(
    "button",
    {
      type: "button",
      className: `ap-ed__btn${activo ? " is-on" : ""}${ancho ? " ap-ed__btn--ancho" : ""}`,
      title: titulo,
      "aria-label": titulo,
      "aria-pressed": activo,
      onMouseDown: (e) => e.preventDefault(),
      onClick: onAccion
    },
    children
  );
}

export function EditorTexto({ valorInicial = "", onCambio, etiqueta, placeholder = "", alto = 150, idEtiqueta }) {
  const area = useRef(null);
  const seleccion = useRef(null);
  const [activos, setActivos] = useState({});
  const [menu, setMenu] = useState(null);
  const [vacio, setVacio] = useState(!textoVisible(htmlSeguro(valorInicial)));
  const [enlace, setEnlace] = useState("");

  useEffect(() => {
    if (area.current) area.current.innerHTML = htmlSeguro(valorInicial);
    /* Solo al montar: despues el contenido lo maneja el navegador. */
  }, []);

  const avisar = useCallback(() => {
    const html = htmlSeguro(area.current?.innerHTML ?? "");
    setVacio(!textoVisible(html));
    onCambio?.(textoVisible(html) ? html : "");
  }, [onCambio]);

  const leerEstado = useCallback(() => {
    const sel = window.getSelection();
    if (!sel?.rangeCount || !area.current?.contains(sel.anchorNode)) return;
    seleccion.current = sel.getRangeAt(0).cloneRange();
    let bloque = "p";
    try {
      bloque = String(document.queryCommandValue("formatBlock") || "p").toLowerCase().replace(/[<>]/g, "");
    } catch {
      /* sin valor */
    }
    setActivos({
      bold: estado("bold"), italic: estado("italic"), underline: estado("underline"), strikeThrough: estado("strikeThrough"),
      insertUnorderedList: estado("insertUnorderedList"), insertOrderedList: estado("insertOrderedList"),
      justifyLeft: estado("justifyLeft"), justifyCenter: estado("justifyCenter"), justifyRight: estado("justifyRight"), justifyFull: estado("justifyFull"),
      bloque
    });
  }, []);

  useEffect(() => {
    document.addEventListener("selectionchange", leerEstado);
    return () => document.removeEventListener("selectionchange", leerEstado);
  }, [leerEstado]);

  /* Vuelve a poner la seleccion guardada (al usar un menu desplegable el foco se va). */
  const restaurar = () => {
    area.current?.focus();
    if (seleccion.current) {
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(seleccion.current);
    }
  };

  const aplicar = (nombre, valor = null) => {
    restaurar();
    /* Estilos solo para los colores; negrita y demas como etiquetas (<strong>...). */
    const conEstilo = nombre === "foreColor" || nombre === "hiliteColor";
    comando("styleWithCSS", conEstilo);
    comando("defaultParagraphSeparator", "p");
    comando(nombre, valor);
    if (conEstilo) comando("styleWithCSS", false);
    setMenu(null);
    avisar();
    leerEstado();
  };

  /* Interlineado: se aplica a los parrafos tocados por la seleccion. */
  const interlinear = (valor) => {
    restaurar();
    const sel = window.getSelection();
    if (!sel?.rangeCount) return;
    const rango = sel.getRangeAt(0);
    let bloques = [...area.current.querySelectorAll(BLOQUES)].filter((b) => rango.intersectsNode(b));
    if (bloques.length === 0) {
      comando("formatBlock", "<p>");
      const nodo = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement;
      const bloque = nodo?.closest?.(BLOQUES);
      bloques = bloque && area.current.contains(bloque) ? [bloque] : [];
    }
    bloques.forEach((b) => {
      b.style.lineHeight = valor;
    });
    setMenu(null);
    avisar();
  };

  const ponerEnlace = (evento) => {
    evento?.preventDefault();
    const direccion = enlace.trim();
    if (!direccion) return;
    const conProtocolo = /^(https?:\/\/|mailto:)/i.test(direccion) ? direccion : `https://${direccion}`;
    restaurar();
    if (window.getSelection()?.isCollapsed) comando("insertText", direccion);
    comando("createLink", conProtocolo);
    setEnlace("");
    setMenu(null);
    avisar();
  };

  /* Pegar: solo el formato permitido (lo que viene de Word o de la web se limpia). */
  const alPegar = (evento) => {
    evento.preventDefault();
    const datos = evento.clipboardData;
    const html = datos.getData("text/html");
    const limpio = html ? htmlSeguro(html) : htmlSeguro(datos.getData("text/plain"));
    comando("insertHTML", limpio);
    avisar();
  };

  const alternar = (nombre) => setMenu((actual) => (actual === nombre ? null : nombre));

  return h(
    "div",
    { className: "ap-ed" },
    h(
      "div",
      { className: "ap-ed__barra", role: "toolbar", "aria-label": `Formato de ${etiqueta ?? "texto"}` },
      h(
        "select",
        {
          className: "ap-ed__bloque",
          "aria-label": "Tipo de texto",
          value: ["h3", "h4"].includes(activos.bloque) ? activos.bloque : "p",
          onMouseDown: () => leerEstado(),
          onChange: (e) => aplicar("formatBlock", `<${e.target.value}>`)
        },
        h("option", { value: "p" }, "Párrafo"),
        h("option", { value: "h3" }, "Título"),
        h("option", { value: "h4" }, "Subtítulo")
      ),
      h(BotonBarra, { titulo: "Negrita (Ctrl+B)", activo: activos.bold, onAccion: () => aplicar("bold") }, h("b", null, "B")),
      h(BotonBarra, { titulo: "Cursiva (Ctrl+I)", activo: activos.italic, onAccion: () => aplicar("italic") }, h("i", null, "I")),
      h(BotonBarra, { titulo: "Subrayado (Ctrl+U)", activo: activos.underline, onAccion: () => aplicar("underline") }, h("u", null, "U")),
      h(BotonBarra, { titulo: "Tachado", activo: activos.strikeThrough, onAccion: () => aplicar("strikeThrough") }, h("s", null, "S")),
      h("span", { className: "ap-ed__sep" }),
      h(
        "div",
        { className: "ap-ed__grupo" },
        h(BotonBarra, { titulo: "Color de texto", activo: menu === "color", onAccion: () => alternar("color"), ancho: true }, h("span", { className: "ap-ed__letra" }, "A"), h("span", { className: "ap-ed__flecha" }, "▾")),
        menu === "color"
          ? h(
              "div",
              { className: "ap-ed__menu", role: "menu" },
              h("p", null, "Color de texto"),
              h("div", { className: "ap-ed__paleta" }, COLORES_TEXTO.map((c) => h("button", { key: c, type: "button", className: "ap-ed__muestra", style: { background: c }, title: c, "aria-label": `Color ${c}`, onMouseDown: (e) => e.preventDefault(), onClick: () => aplicar("foreColor", c) })))
            )
          : null
      ),
      h(
        "div",
        { className: "ap-ed__grupo" },
        h(BotonBarra, { titulo: "Resaltar", activo: menu === "resaltar", onAccion: () => alternar("resaltar"), ancho: true }, h(Trazo, { nombre: "resaltar" }), h("span", { className: "ap-ed__flecha" }, "▾")),
        menu === "resaltar"
          ? h(
              "div",
              { className: "ap-ed__menu", role: "menu" },
              h("p", null, "Resaltado"),
              h(
                "div",
                { className: "ap-ed__paleta" },
                COLORES_RESALTADO.map((c) => h("button", { key: c, type: "button", className: "ap-ed__muestra", style: { background: c }, "aria-label": `Resaltar ${c}`, onMouseDown: (e) => e.preventDefault(), onClick: () => aplicar("hiliteColor", c) })),
                h("button", { type: "button", className: "ap-ed__muestra ap-ed__muestra--sin", "aria-label": "Quitar resaltado", title: "Quitar resaltado", onMouseDown: (e) => e.preventDefault(), onClick: () => aplicar("hiliteColor", "transparent") }, "✕")
              )
            )
          : null
      ),
      h("span", { className: "ap-ed__sep" }),
      h(BotonBarra, { titulo: "Alinear a la izquierda", activo: activos.justifyLeft, onAccion: () => aplicar("justifyLeft") }, h(Trazo, { nombre: "izq" })),
      h(BotonBarra, { titulo: "Centrar", activo: activos.justifyCenter, onAccion: () => aplicar("justifyCenter") }, h(Trazo, { nombre: "centro" })),
      h(BotonBarra, { titulo: "Alinear a la derecha", activo: activos.justifyRight, onAccion: () => aplicar("justifyRight") }, h(Trazo, { nombre: "der" })),
      h(BotonBarra, { titulo: "Justificar", activo: activos.justifyFull, onAccion: () => aplicar("justifyFull") }, h(Trazo, { nombre: "just" })),
      h(
        "div",
        { className: "ap-ed__grupo" },
        h(BotonBarra, { titulo: "Interlineado", activo: menu === "interlineado", onAccion: () => alternar("interlineado"), ancho: true }, h(Trazo, { nombre: "interlineado" }), h("span", { className: "ap-ed__flecha" }, "▾")),
        menu === "interlineado"
          ? h(
              "div",
              { className: "ap-ed__menu ap-ed__menu--lista", role: "menu" },
              h("p", null, "Interlineado"),
              INTERLINEADOS.map(([valor, nombre, numero]) => h("button", { key: valor, type: "button", role: "menuitem", onMouseDown: (e) => e.preventDefault(), onClick: () => interlinear(valor) }, h("span", null, nombre), h("span", null, numero)))
            )
          : null
      ),
      h("span", { className: "ap-ed__sep" }),
      h(BotonBarra, { titulo: "Lista con viñetas", activo: activos.insertUnorderedList, onAccion: () => aplicar("insertUnorderedList") }, h(Trazo, { nombre: "ul" })),
      h(BotonBarra, { titulo: "Lista numerada", activo: activos.insertOrderedList, onAccion: () => aplicar("insertOrderedList") }, h(Trazo, { nombre: "ol" })),
      h(BotonBarra, { titulo: "Cita", activo: activos.bloque === "blockquote", onAccion: () => aplicar("formatBlock", activos.bloque === "blockquote" ? "<p>" : "<blockquote>") }, h(Trazo, { nombre: "cita" })),
      h(
        "div",
        { className: "ap-ed__grupo" },
        h(BotonBarra, { titulo: "Insertar enlace", activo: menu === "enlace", onAccion: () => alternar("enlace") }, h(Trazo, { nombre: "enlace" })),
        menu === "enlace"
          ? h(
              "form",
              { className: "ap-ed__menu ap-ed__menu--enlace", onSubmit: ponerEnlace },
              h("p", null, "Enlace"),
              h("input", { className: "ap-entrada ap-entrada--chica", type: "url", placeholder: "https://…", "aria-label": "Dirección del enlace", value: enlace, autoFocus: true, onChange: (e) => setEnlace(e.target.value) }),
              h("button", { type: "submit", className: "ap-btn ap-btn--primario ap-btn--chico" }, "Poner enlace")
            )
          : null
      ),
      h("span", { className: "ap-ed__sep" }),
      h(BotonBarra, { titulo: "Deshacer (Ctrl+Z)", onAccion: () => aplicar("undo") }, h(Trazo, { nombre: "deshacer" })),
      h(BotonBarra, { titulo: "Rehacer (Ctrl+Y)", onAccion: () => aplicar("redo") }, h(Trazo, { nombre: "rehacer" })),
      h(
        BotonBarra,
        { titulo: "Quitar formato", onAccion: () => { aplicar("removeFormat"); aplicar("unlink"); }, ancho: true },
        h(Trazo, { nombre: "limpiar" }),
        h("span", { className: "ap-ed__texto-btn" }, "Quitar formato")
      )
    ),
    h("div", {
      ref: area,
      className: `ap-ed__area ap-rico${vacio ? " is-vacio" : ""}`,
      contentEditable: true,
      suppressContentEditableWarning: true,
      role: "textbox",
      "aria-multiline": "true",
      "aria-label": etiqueta,
      "aria-labelledby": idEtiqueta,
      "data-placeholder": placeholder,
      style: { minHeight: `${alto}px` },
      onInput: avisar,
      onPaste: alPegar,
      onKeyUp: leerEstado,
      onMouseUp: leerEstado,
      onFocus: () => setMenu(null)
    })
  );
}

/* Muestra un texto guardado con formato (ya limpio en el servidor; se vuelve a limpiar aca). */
export function TextoRico({ html, className = "" }) {
  return h("div", { className: `ap-rico ${className}`.trim(), dangerouslySetInnerHTML: { __html: htmlSeguro(html) } });
}

/* HTML seguro para los textos con formato de Aula Prece (muro y consignas).

   Lo usan el servidor (antes de guardar en SQL Server) y la web (antes de mostrar),
   asi que no depende del DOM. Solo pasan los formatos de la barra del editor:

     etiquetas:  p, br, h3, h4, strong, em, u, s, ul, ol, li, blockquote, a, span
     estilos:    text-align (left|center|right|justify), line-height (1|1.5|1.8|2),
                 color y background-color (hex o rgb)
     enlaces:    solo http, https y mailto; siempre abren aparte con rel="noopener noreferrer"

   Todo lo demas se descarta: scripts, estilos, iframes, imagenes, atributos on*,
   clases, comentarios y cualquier etiqueta desconocida (se conserva su texto). */

const BLOQUES_PELIGROSOS = ["script", "style", "iframe", "object", "embed", "noscript", "template", "svg", "math", "head", "title", "textarea", "select", "button", "form"];

/* Equivalencias: lo que generan los navegadores y Word se lleva a la etiqueta permitida. */
const EQUIVALENCIAS = { b: "strong", i: "em", strike: "s", del: "s", div: "p", h1: "h3", h2: "h3", h5: "h4", h6: "h4", font: "span" };

const PERMITIDAS = new Set(["p", "br", "h3", "h4", "strong", "em", "u", "s", "ul", "ol", "li", "blockquote", "a", "span"]);
const CON_ESTILO = new Set(["p", "h3", "h4", "li", "blockquote", "span"]);
const BLOQUE = new Set(["p", "h3", "h4", "li", "blockquote"]);
const ALINEACIONES = new Set(["left", "center", "right", "justify"]);
const INTERLINEADOS = new Map([["1", "1"], ["1.0", "1"], ["1.5", "1.5"], ["1.8", "1.8"], ["2", "2"], ["2.0", "2"]]);

export const MAX_HTML = 20000;

function escaparTexto(texto) {
  return String(texto).replace(/&(?!(?:[a-zA-Z]{2,8}|#\d{1,6}|#x[0-9a-fA-F]{1,6});)/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function escaparAtributo(valor) {
  return String(valor).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function decodificar(texto) {
  return String(texto)
    .replace(/&#x([0-9a-f]+);?/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);?/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&");
}

/* #abc, #aabbcc o rgb(r, g, b) -> #aabbcc. Cualquier otra cosa: null. */
export function colorSeguro(valor) {
  const v = String(valor ?? "").trim().toLowerCase();
  const corto = v.match(/^#([0-9a-f])([0-9a-f])([0-9a-f])$/);
  if (corto) return `#${corto[1]}${corto[1]}${corto[2]}${corto[2]}${corto[3]}${corto[3]}`;
  if (/^#[0-9a-f]{6}$/.test(v)) return v;
  const rgb = v.match(/^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*([\d.]+)\s*)?\)$/);
  if (rgb) {
    if (rgb[4] !== undefined && Number(rgb[4]) === 0) return null;
    const partes = rgb.slice(1, 4).map(Number);
    if (partes.some((n) => n > 255)) return null;
    return `#${partes.map((n) => n.toString(16).padStart(2, "0")).join("")}`;
  }
  return null;
}

/* Formato que el navegador escribe como estilo (font-weight: bold...) -> etiquetas. */
function marcasDeEstilo(crudo) {
  const marcas = [];
  for (const declaracion of decodificar(crudo).toLowerCase().split(";")) {
    const [propiedad, valor = ""] = declaracion.split(":").map((t) => t.trim());
    if (propiedad === "font-weight" && (valor === "bold" || valor === "bolder" || Number(valor) >= 600)) marcas.push("strong");
    if (propiedad === "font-style" && valor === "italic") marcas.push("em");
    if (propiedad === "text-decoration" || propiedad === "text-decoration-line") {
      if (valor.includes("underline")) marcas.push("u");
      if (valor.includes("line-through")) marcas.push("s");
    }
  }
  return [...new Set(marcas)];
}

function estiloSeguro(etiqueta, crudo) {
  const reglas = [];
  for (const declaracion of decodificar(crudo).split(";")) {
    const separador = declaracion.indexOf(":");
    if (separador < 0) continue;
    const propiedad = declaracion.slice(0, separador).trim().toLowerCase();
    const valor = declaracion.slice(separador + 1).trim().toLowerCase().replace(/\s*!important$/, "");
    if (propiedad === "text-align" && BLOQUE.has(etiqueta) && ALINEACIONES.has(valor)) reglas.push(`text-align: ${valor}`);
    if (propiedad === "line-height" && BLOQUE.has(etiqueta) && INTERLINEADOS.has(valor)) reglas.push(`line-height: ${INTERLINEADOS.get(valor)}`);
    if (propiedad === "color" && colorSeguro(valor)) reglas.push(`color: ${colorSeguro(valor)}`);
    if ((propiedad === "background-color" || propiedad === "background") && colorSeguro(valor)) reglas.push(`background-color: ${colorSeguro(valor)}`);
  }
  return [...new Map(reglas.map((r) => [r.split(":")[0], r])).values()].join("; ");
}

export function enlaceSeguro(valor) {
  const href = decodificar(valor ?? "").trim().replace(/[\u0000-\u001f\u007f\s]+/g, "");
  return /^(https?:\/\/|mailto:)/i.test(href) && href.length <= 500 ? href : null;
}

function atributos(crudo) {
  const lista = {};
  const patron = /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m;
  while ((m = patron.exec(crudo))) lista[m[1].toLowerCase()] = m[2] ?? m[3] ?? m[4] ?? "";
  return lista;
}

/* Texto sin formato (o un HTML viejo sin etiquetas) -> parrafos escapados. */
function textoAParrafos(texto) {
  return String(texto)
    .replace(/\r\n?/g, "\n")
    .split(/\n{2,}/)
    .map((bloque) => bloque.trim())
    .filter(Boolean)
    .map((bloque) => `<p>${escaparTexto(bloque).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

export function htmlSeguro(entrada) {
  if (entrada === null || entrada === undefined) return "";
  let html = String(entrada);
  /* Es HTML si trae al menos una etiqueta de verdad (<p>, </strong>, <br/>...): "<párrafo>" es texto. */
  if (!/<\/?[a-zA-Z][a-zA-Z0-9:-]*(?=[\s/>])[^>]*>/.test(html)) return textoAParrafos(html);

  html = html.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[[\s\S]*?\]\]>/g, "").replace(/<![^>]*>/g, "").replace(/<\?[\s\S]*?\?>/g, "");
  for (const etiqueta of BLOQUES_PELIGROSOS) {
    html = html.replace(new RegExp(`<${etiqueta}\\b[\\s\\S]*?<\\/${etiqueta}\\s*>`, "gi"), "");
    html = html.replace(new RegExp(`<${etiqueta}\\b[^>]*>`, "gi"), "");
  }

  const salida = [];
  const abiertas = [];
  const cerrar = (tope) => {
    salida.push(...[...tope.marcas].reverse().map((marca) => `</${marca}>`));
    if (tope.emite) salida.push(`</${tope.etiqueta}>`);
  };
  const token = /<(\/?)([a-zA-Z][a-zA-Z0-9:-]*)(?=[\s/>])([^>]*)>|([^<]+)|</g;
  let m;
  while ((m = token.exec(html))) {
    if (m[4] !== undefined || m[0] === "<") {
      salida.push(m[0] === "<" ? "&lt;" : escaparTexto(m[4]));
      continue;
    }
    const cierre = m[1] === "/";
    const original = m[2].toLowerCase();
    const etiqueta = EQUIVALENCIAS[original] ?? original;
    if (!PERMITIDAS.has(etiqueta)) continue;

    if (etiqueta === "br") {
      if (!cierre) salida.push("<br>");
      continue;
    }

    if (cierre) {
      let posicion = -1;
      for (let i = abiertas.length - 1; i >= 0; i -= 1) if (abiertas[i].etiqueta === etiqueta) { posicion = i; break; }
      if (posicion < 0) continue;
      while (abiertas.length > posicion) cerrar(abiertas.pop());
      continue;
    }

    const attrs = atributos(m[3]);
    let extra = "";
    if (CON_ESTILO.has(etiqueta)) {
      let estilo = attrs.style ? estiloSeguro(etiqueta, attrs.style) : "";
      if (original === "font" && attrs.color && colorSeguro(attrs.color)) estilo = [estilo, `color: ${colorSeguro(attrs.color)}`].filter(Boolean).join("; ");
      if (BLOQUE.has(etiqueta) && attrs.align && ALINEACIONES.has(attrs.align.toLowerCase())) estilo = [estilo, `text-align: ${attrs.align.toLowerCase()}`].filter(Boolean).join("; ");
      if (estilo) extra = ` style="${escaparAtributo(estilo)}"`;
    }
    if (etiqueta === "a") {
      const href = enlaceSeguro(attrs.href);
      if (href) extra = ` href="${escaparAtributo(href)}" target="_blank" rel="noopener noreferrer"`;
    }
    /* Un span sin estilo permitido o un enlace con direccion no valida no se emiten:
       se conserva solo su contenido. */
    const emite = !((etiqueta === "span" || etiqueta === "a") && !extra);
    const marcas = CON_ESTILO.has(etiqueta) && attrs.style ? marcasDeEstilo(attrs.style) : [];
    abiertas.push({ etiqueta, emite, marcas });
    if (emite) salida.push(`<${etiqueta}${extra}>`);
    salida.push(...marcas.map((marca) => `<${marca}>`));
  }
  while (abiertas.length) cerrar(abiertas.pop());

  return salida
    .join("")
    .replace(/<(strong|em|u|s|span)(?: style="[^"]*")?><\/\1>/g, "")
    /* Renglones vacios que el editor deja al final. */
    .replace(/(?:<p(?: style="[^"]*")?>(?:<br>)?<\/p>)+$/, "")
    .trim();
}

/* Texto visible (para validar que no este vacio y medir el largo). */
export function textoVisible(html) {
  return decodificar(String(html ?? "").replace(/<br\s*\/?>/gi, "\n").replace(/<\/(p|h3|h4|li|blockquote)>/gi, "\n").replace(/<[^>]*>/g, "")).replace(/ /g, " ").trim();
}

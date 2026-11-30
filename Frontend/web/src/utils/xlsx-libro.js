/* Piezas para armar un .xlsx con estilos a mano (OOXML en un zip sin compresion),
   porque la libreria xlsx de la app no escribe estilos. Lo usa la planilla de
   asistencia; la de calificaciones tiene su propia copia en planilla-xlsx.js. */

import { crearZip } from "./zip-store.js";

const limpiar = (t) => String(t ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "");
export const esc = (t) => limpiar(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function letra(n) {
  let s = "";
  for (let k = n; k > 0; k = Math.floor((k - 1) / 26)) s = String.fromCharCode(65 + ((k - 1) % 26)) + s;
  return s;
}
export const ref = (r, c) => `${letra(c)}${r}`;

export class Estilos {
  constructor(colorTexto = "1A1A1F") {
    this.colorTexto = colorTexto;
    this.fuentes = [];
    this.rellenos = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
    this.bordes = ["<border><left/><right/><top/><bottom/><diagonal/></border>"];
    this.xfs = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
    this.fuente({});
  }
  _id(lista, xml) {
    const i = lista.indexOf(xml);
    if (i >= 0) return i;
    lista.push(xml);
    return lista.length - 1;
  }
  fuente({ b = false, i = false, sz = 10, color = this.colorTexto } = {}) {
    return this._id(this.fuentes, `<font>${b ? "<b/>" : ""}${i ? "<i/>" : ""}<sz val="${sz}"/><color rgb="FF${color}"/><name val="Arial"/><family val="2"/></font>`);
  }
  borde(spec = {}, estilo = "thin") {
    const lado = (n, c) => (c ? `<${n} style="${estilo}"><color rgb="FF${c}"/></${n}>` : `<${n}/>`);
    return this._id(this.bordes, `<border>${lado("left", spec.l)}${lado("right", spec.r)}${lado("top", spec.t)}${lado("bottom", spec.b)}<diagonal/></border>`);
  }
  relleno(color) {
    if (!color) return 0;
    return this._id(this.rellenos, `<fill><patternFill patternType="solid"><fgColor rgb="FF${color}"/><bgColor indexed="64"/></patternFill></fill>`);
  }
  /* o: { b, i, sz, color, fill, bordes: { l, r, t, b }, grosor, h, v, wrap, indent, fmt } */
  xf(o = {}) {
    const f = this.fuente(o);
    const r = this.relleno(o.fill);
    const bo = o.bordes ? this.borde(o.bordes, o.grosor ?? "thin") : 0;
    const al = `<alignment horizontal="${o.h ?? "general"}" vertical="${o.v ?? "center"}"${o.wrap ? ' wrapText="1"' : ""}${o.indent ? ` indent="${o.indent}"` : ""}/>`;
    return this._id(this.xfs, `<xf numFmtId="${o.fmt ?? 0}" fontId="${f}" fillId="${r}" borderId="${bo}" xfId="0" applyNumberFormat="1" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${al}</xf>`);
  }
  xml() {
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="${this.fuentes.length}">${this.fuentes.join("")}</fonts><fills count="${this.rellenos.length}">${this.rellenos.join("")}</fills><borders count="${this.bordes.length}">${this.bordes.join("")}</borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${this.xfs.length}">${this.xfs.join("")}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;
  }
}

export class Hoja {
  constructor() {
    this.filas = new Map();
    this.combinadas = [];
  }
  fila(r) {
    if (!this.filas.has(r)) this.filas.set(r, { alto: null, celdas: new Map() });
    return this.filas.get(r);
  }
  alto(r, pt) {
    this.fila(r).alto = pt;
  }
  poner(r, c, valor, s) {
    let xml;
    if (valor === null || valor === undefined || valor === "") xml = `<c r="${ref(r, c)}" s="${s}"/>`;
    else if (typeof valor === "number" && Number.isFinite(valor)) xml = `<c r="${ref(r, c)}" s="${s}"><v>${valor}</v></c>`;
    else xml = `<c r="${ref(r, c)}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${esc(valor)}</t></is></c>`;
    this.fila(r).celdas.set(c, xml);
  }
  /* Combina y aplica el mismo estilo a toda la region (asi lleva bordes completos). */
  combinar(r1, c1, r2, c2, valor, s) {
    for (let r = r1; r <= r2; r += 1) for (let c = c1; c <= c2; c += 1) this.poner(r, c, r === r1 && c === c1 ? valor : null, s);
    if (r1 !== r2 || c1 !== c2) this.combinadas.push(`${ref(r1, c1)}:${ref(r2, c2)}`);
  }
  datos() {
    return [...this.filas.entries()]
      .sort((a, b) => a[0] - b[0])
      .map(([r, { alto, celdas }]) => {
        const cs = [...celdas.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]).join("");
        return `<row r="${r}"${alto ? ` ht="${alto}" customHeight="1"` : ""}>${cs}</row>`;
      })
      .join("");
  }
}

/* Arma el libro de UNA hoja y devuelve los bytes del .xlsx.
   pagina: { papel (9 = A4), orientacion, margenes: { left, right, top, bottom } en pulgadas }
   logo: { sobreBlanco } JPEG en cadena binaria, anclado en A1 (opcional). */
export function armarXlsx({ estilos, hoja, nombreHoja, anchos, ultimaCol, ultimaFila, congelar = null, pagina = {}, pie = "", logo = null, logoPx = 48, color = "591C23" }) {
  const cols = anchos.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join("");
  const m = { left: 0.25, right: 0.2, top: 0.2, bottom: 0.25, ...(pagina.margenes ?? {}) };
  let vista = '<sheetView showGridLines="0" workbookViewId="0"/>';
  if (congelar) {
    const { filas = 0, columnas = 0 } = congelar;
    const celda = ref(filas + 1, columnas + 1);
    vista = `<sheetView showGridLines="0" workbookViewId="0"><pane${columnas ? ` xSplit="${columnas}"` : ""}${filas ? ` ySplit="${filas}"` : ""} topLeftCell="${celda}" activePane="bottomRight" state="frozen"/><selection pane="bottomRight" activeCell="${celda}" sqref="${celda}"/></sheetView>`;
  }
  const xmlHoja = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><tabColor rgb="FF${color}"/><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:${ref(ultimaFila, ultimaCol)}"/><sheetViews>${vista}</sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${cols}</cols><sheetData>${hoja.datos()}</sheetData>${hoja.combinadas.length ? `<mergeCells count="${hoja.combinadas.length}">${hoja.combinadas.map((x) => `<mergeCell ref="${x}"/>`).join("")}</mergeCells>` : ""}<pageMargins left="${m.left}" right="${m.right}" top="${m.top}" bottom="${m.bottom}" header="0.1" footer="0.1"/><pageSetup paperSize="${pagina.papel ?? 9}" orientation="${pagina.orientacion ?? "landscape"}" fitToWidth="1" fitToHeight="1"/>${pie ? `<headerFooter><oddFooter>${pie}</oddFooter></headerFooter>` : ""}${logo ? '<drawing r:id="rId1"/>' : ""}</worksheet>`;
  const libro = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView/></bookViews><sheets><sheet name="${esc(nombreHoja)}" sheetId="1" r:id="rId1"/></sheets><definedNames><definedName name="_xlnm.Print_Area" localSheetId="0">'${esc(nombreHoja)}'!$A$1:$${letra(ultimaCol)}$${ultimaFila}</definedName></definedNames></workbook>`;
  const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const archivos = [
    { nombre: "[Content_Types].xml", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${logo ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ""}</Types>` },
    { nombre: "_rels/.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>` },
    { nombre: "xl/workbook.xml", datos: libro },
    { nombre: "xl/_rels/workbook.xml.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="${REL}/styles" Target="styles.xml"/></Relationships>` },
    { nombre: "xl/styles.xml", datos: estilos.xml() },
    { nombre: "xl/worksheets/sheet1.xml", datos: xmlHoja }
  ];
  if (logo) {
    const px = 9525;
    archivos.push(
      { nombre: "xl/worksheets/_rels/sheet1.xml.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/drawing" Target="../drawings/drawing1.xml"/></Relationships>` },
      { nombre: "xl/drawings/drawing1.xml", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>${3 * px}</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>${3 * px}</xdr:rowOff></xdr:from><xdr:ext cx="${logoPx * px}" cy="${logoPx * px}"/><xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo" descr="Logo de la E.E.S.T. N.º 1"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip xmlns:r="${REL}" r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${logoPx * px}" cy="${logoPx * px}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/></xdr:oneCellAnchor></xdr:wsDr>` },
      { nombre: "xl/drawings/_rels/drawing1.xml.rels", datos: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/image" Target="../media/logo.jpeg"/></Relationships>` },
      { nombre: "xl/media/logo.jpeg", datos: Uint8Array.from(logo.sobreBlanco, (ch) => ch.charCodeAt(0)) }
    );
  }
  return crearZip(archivos);
}

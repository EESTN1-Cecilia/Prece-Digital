/* Excel (.xlsx) con diseno institucional, sin dependencias: arma el paquete
   OOXML a mano (zip sin compresion) para poder dar estilo a las celdas, cosa que
   la version libre de SheetJS no permite.

   armarExcel({
     hoja: "Nómina",
     escuela: 'E.E.S.T. N° 1 «Cecilia Berdichevsky» · Monte Grande',
     titulo: "NÓMINA DE ALUMNOS",
     detalle: "Total: 33 alumnos · Generado el 01/12/2026",
     columnas: [{ titulo: "Apellido", clave: "apellido", ancho: 22, alinear: "izq", negrita: true }],
     filas: [{ apellido: "PEREZ" }],
     etiquetas: { condicion: (valor) => "ok" | "aviso" | "alerta" | "neutro" },
     logo: Uint8Array JPEG (opcional),
     pie: "Prece.Digital"
   }) -> Uint8Array */

const BORDO = "591C23";
const BORDO_CLARO = "F6E9EB";
const TEXTO = "1E293B";
const GRIS = "64748B";
const LINEA = "E2E8F0";
const ZEBRA = "F8FAFC";

const TONOS = {
  ok: { fondo: "ECFDF5", texto: "047857" },
  aviso: { fondo: "FFFBEB", texto: "B45309" },
  alerta: { fondo: "FEF2F2", texto: "B91C1C" },
  neutro: { fondo: "F1F5F9", texto: "475569" }
};

const FILA_TITULO = 1;
const FILA_SUBTITULO = 2;
const FILA_DETALLE = 3;
const FILA_ENCABEZADO = 5;

/* ---------- utilidades XML / zip ---------- */

const escapar = (texto) =>
  String(texto ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

function letraColumna(indice) {
  let n = indice + 1;
  let letras = "";
  while (n > 0) {
    const resto = (n - 1) % 26;
    letras = String.fromCharCode(65 + resto) + letras;
    n = Math.floor((n - 1) / 26);
  }
  return letras;
}

const TABLA_CRC = (() => {
  const tabla = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    tabla[i] = c >>> 0;
  }
  return tabla;
})();

function crc32(bytes) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) crc = TABLA_CRC[(crc ^ bytes[i]) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/* Zip "store" (sin comprimir): Excel lo abre igual y no necesita librerias. */
function armarZip(archivos) {
  const codificar = new TextEncoder();
  const partes = [];
  const central = [];
  let desplazamiento = 0;

  for (const { nombre, contenido } of archivos) {
    const nombreBytes = codificar.encode(nombre);
    const datos = typeof contenido === "string" ? codificar.encode(contenido) : contenido;
    const crc = crc32(datos);

    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // nombres en UTF-8
    local.setUint16(8, 0, true);
    local.setUint32(14, crc, true);
    local.setUint32(18, datos.length, true);
    local.setUint32(22, datos.length, true);
    local.setUint16(26, nombreBytes.length, true);
    partes.push(new Uint8Array(local.buffer), nombreBytes, datos);

    const entrada = new DataView(new ArrayBuffer(46));
    entrada.setUint32(0, 0x02014b50, true);
    entrada.setUint16(4, 20, true);
    entrada.setUint16(6, 20, true);
    entrada.setUint16(8, 0x0800, true);
    entrada.setUint32(16, crc, true);
    entrada.setUint32(20, datos.length, true);
    entrada.setUint32(24, datos.length, true);
    entrada.setUint16(28, nombreBytes.length, true);
    entrada.setUint32(42, desplazamiento, true);
    central.push(new Uint8Array(entrada.buffer), nombreBytes);

    desplazamiento += 30 + nombreBytes.length + datos.length;
  }

  const tamCentral = central.reduce((total, parte) => total + parte.length, 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true);
  fin.setUint16(8, archivos.length, true);
  fin.setUint16(10, archivos.length, true);
  fin.setUint32(12, tamCentral, true);
  fin.setUint32(16, desplazamiento, true);

  const todo = [...partes, ...central, new Uint8Array(fin.buffer)];
  const salida = new Uint8Array(todo.reduce((total, parte) => total + parte.length, 0));
  let posicion = 0;
  for (const parte of todo) {
    salida.set(parte, posicion);
    posicion += parte.length;
  }
  return salida;
}

/* ---------- estilos: registro que deduplica fuentes, rellenos, bordes y formatos ---------- */

function crearEstilos() {
  const fuentes = ['<font><sz val="11"/><color rgb="FF1E293B"/><name val="Calibri"/><family val="2"/></font>'];
  const rellenos = ['<fill><patternFill patternType="none"/></fill>', '<fill><patternFill patternType="gray125"/></fill>'];
  const bordes = ["<border><left/><right/><top/><bottom/><diagonal/></border>"];
  const formatos = ['<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'];
  const indices = new Map();

  const registrar = (lista, xml) => {
    const i = lista.indexOf(xml);
    if (i >= 0) return i;
    lista.push(xml);
    return lista.length - 1;
  };

  function estilo({ tam = 11, negrita = false, cursiva = false, color = TEXTO, fondo = null, borde = null, alinear = "izq", vertical = "center", ajustar = false } = {}) {
    const clave = JSON.stringify([tam, negrita, cursiva, color, fondo, borde, alinear, vertical, ajustar]);
    if (indices.has(clave)) return indices.get(clave);

    const fontId = registrar(fuentes, `<font>${negrita ? "<b/>" : ""}${cursiva ? "<i/>" : ""}<sz val="${tam}"/><color rgb="FF${color}"/><name val="Calibri"/><family val="2"/></font>`);
    const fillId = fondo ? registrar(rellenos, `<fill><patternFill patternType="solid"><fgColor rgb="FF${fondo}"/><bgColor indexed="64"/></patternFill></fill>`) : 0;
    let borderId = 0;
    if (borde) {
      const lado = (tipo, color) => (tipo ? `<${tipo.lado} style="${tipo.estilo}"><color rgb="FF${color}"/></${tipo.lado}>` : "");
      const fino = (l) => ({ lado: l, estilo: "thin" });
      const inferior = borde.inferior ? { lado: "bottom", estilo: borde.inferior } : fino("bottom");
      borderId = registrar(
        bordes,
        `<border>${lado(fino("left"), borde.color)}${lado(fino("right"), borde.color)}${lado(fino("top"), borde.color)}${lado(inferior, borde.colorInferior ?? borde.color)}<diagonal/></border>`
      );
    }
    const horizontal = alinear === "centro" ? "center" : alinear === "der" ? "right" : "left";
    const xf = `<xf numFmtId="0" fontId="${fontId}" fillId="${fillId}" borderId="${borderId}" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="${horizontal}" vertical="${vertical}"${ajustar ? ' wrapText="1"' : ""}${alinear === "izq" ? ' indent="1"' : ""}/></xf>`;
    formatos.push(xf);
    const indice = formatos.length - 1;
    indices.set(clave, indice);
    return indice;
  }

  const xml = () =>
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">
<fonts count="${fuentes.length}">${fuentes.join("")}</fonts>
<fills count="${rellenos.length}">${rellenos.join("")}</fills>
<borders count="${bordes.length}">${bordes.join("")}</borders>
<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
<cellXfs count="${formatos.length}">${formatos.join("")}</cellXfs>
<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
</styleSheet>`;

  return { estilo, xml };
}

/* ---------- libro ---------- */

export function armarExcel({ hoja = "Hoja1", escuela = "", titulo = "", detalle = "", columnas = [], filas = [], etiquetas = {}, logo = null, pie = "" } = {}) {
  const estilos = crearEstilos();
  const ultima = letraColumna(columnas.length - 1);
  const conLogo = logo && logo.length > 0;
  const colTexto = conLogo ? 1 : 0; // con logo, la columna A queda para la imagen
  const celdas = new Map(); // fila -> [xml]
  const altos = new Map();
  const combinadas = [];

  const poner = (fila, col, valor, s) => {
    if (!celdas.has(fila)) celdas.set(fila, []);
    const ref = `${letraColumna(col)}${fila}`;
    if (valor === null || valor === undefined || valor === "") {
      celdas.get(fila).push(`<c r="${ref}" s="${s}"/>`);
    } else if (typeof valor === "number" && Number.isFinite(valor)) {
      celdas.get(fila).push(`<c r="${ref}" s="${s}"><v>${valor}</v></c>`);
    } else {
      celdas.get(fila).push(`<c r="${ref}" s="${s}" t="inlineStr"><is><t xml:space="preserve">${escapar(valor)}</t></is></c>`);
    }
  };
  const banda = (fila, valor, s, sResto = s) => {
    for (let c = 0; c < columnas.length; c += 1) poner(fila, c, c === colTexto ? valor : null, c >= colTexto ? s : sResto);
  };

  /* Encabezado institucional: banda bordo con el logo, el nombre de la escuela y el titulo. */
  const sBordo = estilos.estilo({ fondo: BORDO, color: "FFFFFF" });
  banda(FILA_TITULO, escuela, estilos.estilo({ fondo: BORDO, color: "F3DCE0", tam: 10, vertical: "bottom" }), sBordo);
  banda(FILA_SUBTITULO, titulo, estilos.estilo({ fondo: BORDO, color: "FFFFFF", tam: 18, negrita: true, vertical: "top" }), sBordo);
  banda(FILA_DETALLE, detalle, estilos.estilo({ fondo: BORDO_CLARO, color: BORDO, tam: 10, cursiva: true }));
  altos.set(FILA_TITULO, 24).set(FILA_SUBTITULO, 30).set(FILA_DETALLE, 20).set(FILA_ENCABEZADO - 1, 6).set(FILA_ENCABEZADO, 26);
  combinadas.push(`${letraColumna(colTexto)}${FILA_TITULO}:${ultima}${FILA_TITULO}`, `${letraColumna(colTexto)}${FILA_SUBTITULO}:${ultima}${FILA_SUBTITULO}`, `A${FILA_DETALLE}:${ultima}${FILA_DETALLE}`);
  if (conLogo) combinadas.push(`A${FILA_TITULO}:A${FILA_SUBTITULO}`);
  if (conLogo) {
    /* La celda del detalle arranca en A: el texto va en A aunque haya logo arriba. */
    celdas.set(FILA_DETALLE, []);
    for (let c = 0; c < columnas.length; c += 1) poner(FILA_DETALLE, c, c === 0 ? detalle : null, estilos.estilo({ fondo: BORDO_CLARO, color: BORDO, tam: 10, cursiva: true }));
  }

  /* Encabezado de la tabla. */
  const bordeTabla = { color: LINEA };
  const sEncabezado = estilos.estilo({ fondo: BORDO_CLARO, color: BORDO, negrita: true, tam: 10, alinear: "centro", borde: { color: "E7C9CE", inferior: "medium", colorInferior: BORDO }, ajustar: true });
  columnas.forEach((columna, c) => poner(FILA_ENCABEZADO, c, String(columna.titulo).toUpperCase(), sEncabezado));

  /* Filas: cebra suave, bordes finos y etiquetas de color (condicion, estado). */
  filas.forEach((fila, i) => {
    const numero = FILA_ENCABEZADO + 1 + i;
    const fondo = i % 2 === 1 ? ZEBRA : "FFFFFF";
    altos.set(numero, 20);
    columnas.forEach((columna, c) => {
      const valor = typeof columna.valor === "function" ? columna.valor(fila, i) : fila[columna.clave];
      const tono = etiquetas[columna.clave] ? TONOS[etiquetas[columna.clave](valor, fila)] : null;
      const s = tono
        ? estilos.estilo({ fondo: tono.fondo, color: tono.texto, negrita: true, tam: 10, alinear: "centro", borde: bordeTabla })
        : estilos.estilo({ fondo, color: columna.gris ? GRIS : TEXTO, negrita: Boolean(columna.negrita), tam: 10.5, alinear: columna.alinear ?? "izq", borde: bordeTabla });
      poner(numero, c, valor, s);
    });
  });

  const ultimaFilaDatos = FILA_ENCABEZADO + Math.max(filas.length, 1);
  if (pie) {
    const filaPie = ultimaFilaDatos + 2;
    banda(filaPie, pie, estilos.estilo({ color: GRIS, tam: 9, cursiva: true }));
    if (colTexto === 1) {
      celdas.set(filaPie, []);
      for (let c = 0; c < columnas.length; c += 1) poner(filaPie, c, c === 0 ? pie : null, estilos.estilo({ color: GRIS, tam: 9, cursiva: true }));
    }
    combinadas.push(`A${filaPie}:${ultima}${filaPie}`);
  }

  const rangoFiltro = `A${FILA_ENCABEZADO}:${ultima}${ultimaFilaDatos}`;
  const filasXml = [...celdas.keys()]
    .sort((a, b) => a - b)
    .map((fila) => `<row r="${fila}"${altos.has(fila) ? ` ht="${altos.get(fila)}" customHeight="1"` : ""}>${celdas.get(fila).join("")}</row>`)
    .join("");
  const filaVacia = altos.has(FILA_ENCABEZADO - 1) ? `<row r="${FILA_ENCABEZADO - 1}" ht="${altos.get(FILA_ENCABEZADO - 1)}" customHeight="1"/>` : "";
  const filasOrdenadas = filasXml.replace(`<row r="${FILA_ENCABEZADO}"`, `${filaVacia}<row r="${FILA_ENCABEZADO}"`);

  const hojaXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>
<dimension ref="A1:${ultima}${ultimaFilaDatos + (pie ? 2 : 0)}"/>
<sheetViews><sheetView workbookViewId="0" showGridLines="0"><pane ySplit="${FILA_ENCABEZADO}" topLeftCell="A${FILA_ENCABEZADO + 1}" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A${FILA_ENCABEZADO + 1}" sqref="A${FILA_ENCABEZADO + 1}"/></sheetView></sheetViews>
<sheetFormatPr defaultRowHeight="15"/>
<cols>${columnas.map((columna, c) => `<col min="${c + 1}" max="${c + 1}" width="${columna.ancho ?? 14}" customWidth="1"/>`).join("")}</cols>
<sheetData>${filasOrdenadas}</sheetData>
<autoFilter ref="${rangoFiltro}"/>
<mergeCells count="${combinadas.length}">${combinadas.map((ref) => `<mergeCell ref="${ref}"/>`).join("")}</mergeCells>
<printOptions horizontalCentered="1"/>
<pageMargins left="0.4" right="0.4" top="0.5" bottom="0.6" header="0.3" footer="0.3"/>
<pageSetup paperSize="9" orientation="landscape" fitToWidth="1" fitToHeight="0"/>
<headerFooter><oddFooter>&amp;L&amp;8${escapar(titulo)}&amp;R&amp;8Página &amp;P de &amp;N</oddFooter></headerFooter>
${conLogo ? '<drawing r:id="rId1"/>' : ""}
</worksheet>`;

  const nombreHoja = escapar(String(hoja).slice(0, 31));
  const libroXml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<bookViews><workbookView/></bookViews>
<sheets><sheet name="${nombreHoja}" sheetId="1" r:id="rId1"/></sheets>
<definedNames>
<definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${nombreHoja.replace(/'/g, "''")}'!$A$${FILA_ENCABEZADO}:$${ultima}$${ultimaFilaDatos}</definedName>
<definedName name="_xlnm.Print_Titles" localSheetId="0">'${nombreHoja.replace(/'/g, "''")}'!$${FILA_ENCABEZADO}:$${FILA_ENCABEZADO}</definedName>
</definedNames>
</workbook>`;

  const archivos = [
    {
      nombre: "[Content_Types].xml",
      contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
<Default Extension="xml" ContentType="application/xml"/>
<Default Extension="jpeg" ContentType="image/jpeg"/>
<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>
${conLogo ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ""}
<Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/>
</Types>`
    },
    {
      nombre: "_rels/.rels",
      contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/>
</Relationships>`
    },
    {
      nombre: "docProps/core.xml",
      contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">
<dc:title>${escapar(titulo)}</dc:title><dc:creator>Prece.Digital</dc:creator>
<dcterms:created xsi:type="dcterms:W3CDTF">${new Date().toISOString().replace(/\.\d+Z$/, "Z")}</dcterms:created>
</cp:coreProperties>`
    },
    { nombre: "xl/workbook.xml", contenido: libroXml },
    {
      nombre: "xl/_rels/workbook.xml.rels",
      contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>
<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>
</Relationships>`
    },
    { nombre: "xl/styles.xml", contenido: estilos.xml() },
    { nombre: "xl/worksheets/sheet1.xml", contenido: hojaXml }
  ];

  if (conLogo) {
    /* Logo de 48 px anclado en A1 (ocupa las dos filas de la banda bordo). */
    const lado = 48 * 9525; // EMU
    archivos.push(
      {
        nombre: "xl/worksheets/_rels/sheet1.xml.rels",
        contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/>
</Relationships>`
      },
      {
        nombre: "xl/drawings/drawing1.xml",
        contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">
<xdr:oneCellAnchor><xdr:from><xdr:col>0</xdr:col><xdr:colOff>57150</xdr:colOff><xdr:row>0</xdr:row><xdr:rowOff>47625</xdr:rowOff></xdr:from><xdr:ext cx="${lado}" cy="${lado}"/>
<xdr:pic><xdr:nvPicPr><xdr:cNvPr id="2" name="Logo"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr>
<xdr:blipFill><a:blip r:embed="rId1"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill>
<xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${lado}" cy="${lado}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic>
<xdr:clientData/></xdr:oneCellAnchor>
</xdr:wsDr>`
      },
      {
        nombre: "xl/drawings/_rels/drawing1.xml.rels",
        contenido: `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">
<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/image1.jpeg"/>
</Relationships>`
      },
      { nombre: "xl/media/image1.jpeg", contenido: logo }
    );
  }

  return armarZip(archivos);
}

export function binarioABytes(binario) {
  const bytes = new Uint8Array(binario.length);
  for (let i = 0; i < binario.length; i += 1) bytes[i] = binario.charCodeAt(i) & 0xff;
  return bytes;
}

export function descargarExcel(bytes, nombre) {
  const blob = new Blob([bytes], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.appendChild(enlace);
  enlace.click();
  enlace.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

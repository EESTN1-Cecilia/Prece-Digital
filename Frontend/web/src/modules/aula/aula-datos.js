import { diasEntre, estadoTemporal, hoyEnBuenosAires } from "../calendario/calendario-datos.js";
/* Aula Prece: funciones puras de presentacion (sin React), probadas en aula-datos.test.mjs. */

export const SECCIONES = [
  { id: "muro", titulo: "Muro", grupo: "Aula" },
  { id: "trabajos", titulo: "Trabajos", grupo: "Aula" },
  { id: "evaluaciones", titulo: "Evaluaciones", grupo: "Aula" },
  { id: "personas", titulo: "Personas", grupo: "Curso" },
  { id: "calificaciones", titulo: "Calificaciones", grupo: "Curso" }
];

export const TIPOS_PUBLICACION = [
  { id: "anuncio", titulo: "Anuncio", ceja: "Anuncio" },
  { id: "recordatorio", titulo: "Recordatorio", ceja: "Recordatorio" },
  { id: "pregunta", titulo: "Pregunta rápida", ceja: "Pregunta" },
  { id: "material", titulo: "Material", ceja: "Material" }
];

export const CUENTA_PARA = [
  { id: "1c", titulo: "1.° cuatrimestre" },
  { id: "2c", titulo: "2.° cuatrimestre" },
  { id: "intensificacion", titulo: "Intensificación" },
  { id: "ninguna", titulo: "No lleva nota" }
];

export const TIPOS_PREGUNTA = [
  { id: "opcion", titulo: "Opción múltiple" },
  { id: "vf", titulo: "Verdadero o falso" },
  { id: "corta", titulo: "Respuesta corta" },
  { id: "desarrollo", titulo: "Desarrollo" }
];

export const seccionValida = (seccion) => (SECCIONES.some((s) => s.id === seccion) ? seccion : "muro");

/* "Matemática" -> "MAT"; "Laboratorio de Programación" -> "LAB". */
export function codigoMateria(materia) {
  const limpio = String(materia ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").trim();
  return (limpio.slice(0, 3) || "AUL").toUpperCase();
}

export function iniciales(texto) {
  const partes = String(texto ?? "").replace(/@.*/, "").split(/[\s.,_-]+/).filter(Boolean);
  return ((partes[0]?.[0] ?? "") + (partes[1]?.[0] ?? "")).toUpperCase() || "?";
}

export function nombreAlumno(alumno) {
  return [String(alumno?.apellido ?? "").toUpperCase(), alumno?.nombre].filter(Boolean).join(", ");
}

/* 7 o más: TEA; 6 o menos: TEP. */
export function valoracionDe(nota) {
  if (nota === null || nota === undefined || nota === "") return null;
  return Number(nota) >= 7 ? "TEA" : "TEP";
}

export function formatoNota(nota) {
  if (nota === null || nota === undefined || nota === "") return "—";
  const n = Number(nota);
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ",");
}

/* Tono del casillero de una nota: ok (7+), aviso (4-6), alerta (1-3 o sin entregar). */
export function tonoNota(registro) {
  if (!registro) return "vacio";
  if (registro.estado === "sin_entregar") return "alerta";
  if (registro.nota === null || registro.nota === undefined) return registro.estado === "tarde" ? "aviso" : "pendiente";
  const n = Number(registro.nota);
  return n >= 7 ? "ok" : n >= 4 ? "aviso" : "alerta";
}

const DIAS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];

/* "jue 10/12 · 23:59" en hora de Argentina. */
export function fechaCorta(iso, { conHora = true } = {}) {
  if (!iso) return null;
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return null;
  const ar = new Date(fecha.getTime() - 3 * 3600 * 1000);
  const dd = String(ar.getUTCDate()).padStart(2, "0");
  const mm = String(ar.getUTCMonth() + 1).padStart(2, "0");
  const hora = `${String(ar.getUTCHours()).padStart(2, "0")}:${String(ar.getUTCMinutes()).padStart(2, "0")}`;
  return `${DIAS[ar.getUTCDay()]} ${dd}/${mm}${conHora ? ` · ${hora}` : ""}`;
}

/* Valor de un <input type="datetime-local"> (hora de Argentina) -> ISO con -03:00. */
export function localAIso(valor) {
  if (!valor) return null;
  return /T\d{2}:\d{2}$/.test(valor) ? `${valor}:00-03:00` : null;
}

export function vencido(iso, ahora = new Date()) {
  return Boolean(iso) && new Date(iso).getTime() < ahora.getTime();
}

/* Promedio del curso para una columna (ignora vacios; sin entregar cuenta como 1). */
export function promedioColumna(filas, clave) {
  const valores = filas
    .map((fila) => fila.notas?.[clave])
    .filter(Boolean)
    .map((registro) => (registro.estado === "sin_entregar" ? 1 : registro.nota))
    .filter((valor) => valor !== null && valor !== undefined)
    .map(Number);
  return valores.length ? Math.round((valores.reduce((s, v) => s + v, 0) / valores.length) * 10) / 10 : null;
}

/* Valida el formulario de una pregunta antes de mandarlo. Devuelve el mensaje o null. */
export function problemaDePregunta(pregunta) {
  if (!String(pregunta.enunciado ?? "").trim()) return "Escribí el enunciado.";
  if (pregunta.tipo === "opcion") {
    const opciones = (pregunta.opciones ?? []).filter((o) => String(o.texto ?? "").trim());
    if (opciones.length < 2) return "Poné al menos 2 opciones.";
    if (!opciones.some((o) => o.correcta)) return "Marcá cuál es la correcta.";
  }
  return null;
}

/* ---------- Adjuntos ---------- */

export const MAX_ARCHIVO_BYTES = 5 * 1024 * 1024;
export const MAX_ARCHIVOS = 5;
export const EXTENSIONES_ARCHIVO = ["pdf", "doc", "docx", "xls", "xlsx", "ppt", "pptx", "jpg", "jpeg", "png", "zip"];
export const ACEPTA_ARCHIVOS = EXTENSIONES_ARCHIVO.map((e) => `.${e}`).join(",");

export function extensionDe(nombre) {
  const partes = String(nombre ?? "").toLowerCase().split(".");
  return partes.length > 1 ? partes.pop() : "";
}

/* Etiqueta y color del icono del archivo. */
export function claseArchivo(nombre) {
  const ext = extensionDe(nombre);
  if (ext === "pdf") return { etiqueta: "PDF", tono: "pdf" };
  if (ext === "doc" || ext === "docx") return { etiqueta: "DOC", tono: "doc" };
  if (ext === "xls" || ext === "xlsx") return { etiqueta: "XLS", tono: "xls" };
  if (ext === "ppt" || ext === "pptx") return { etiqueta: "PPT", tono: "ppt" };
  if (ext === "jpg" || ext === "jpeg" || ext === "png") return { etiqueta: "IMG", tono: "img" };
  if (ext === "zip") return { etiqueta: "ZIP", tono: "zip" };
  return { etiqueta: "ARCH", tono: "zip" };
}

export function tamanoLegible(bytes) {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

/* Problema de un archivo antes de subirlo (null si esta bien). */
export function problemaDeArchivo(nombre, bytes) {
  if (!EXTENSIONES_ARCHIVO.includes(extensionDe(nombre))) return "Tipo no permitido: subí PDF, Word, Excel, PowerPoint, JPG, PNG o ZIP.";
  if (bytes > MAX_ARCHIVO_BYTES) return `Pesa ${tamanoLegible(bytes)}: el máximo es 5 MB.`;
  return null;
}

/* Medidas para achicar una foto: el lado mayor queda en `maximo` px. */
export function medidasReducidas(ancho, alto, maximo = 1600) {
  const mayor = Math.max(ancho, alto);
  if (mayor <= maximo) return { ancho, alto };
  const escala = maximo / mayor;
  return { ancho: Math.round(ancho * escala), alto: Math.round(alto * escala) };
}

/* ---------- conexion con Google Drive ---------- */

const MOTIVOS = {
  otra_cuenta: "Elegiste una cuenta de Google distinta a la de Prece. Volvé a intentar y elegí la misma cuenta con la que entrás acá.",
  sin_permiso: "Google no te dio el permiso para guardar archivos en tu Drive. Volvé a intentar y dejá tildada la casilla de Drive.",
  cancelado: "Cancelaste la conexión antes de terminar. Cuando quieras, volvé a intentar.",
  estado_invalido: "El intento de conexión venció. Volvé a intentar.",
  no_configurado: "La conexión con Google Drive todavía no está configurada en el servidor.",
  google: "Google no pudo completar la conexión. Probá de nuevo en un momento."
};

export const textoDeMotivo = (motivo) => MOTIVOS[motivo] ?? MOTIVOS.google;

/* El resultado vuelve en la URL (?drive=ok|error&motivo=...) antes del #: se lee una vez y se limpia. */
export function resultadoEnUrl(ubicacion = window.location, historial = window.history) {
  const params = new URLSearchParams(ubicacion.search);
  const resultado = params.get("drive");
  if (!resultado) return null;
  const motivo = params.get("motivo");
  params.delete("drive");
  params.delete("motivo");
  const resto = params.toString();
  historial?.replaceState?.(null, "", `${ubicacion.pathname}${resto ? `?${resto}` : ""}${ubicacion.hash}`);
  return resultado === "ok" ? { ok: true } : { ok: false, motivo };
}

/* Texto sin formato de un HTML guardado (vistas previas y tooltips de la devolucion). */
export function textoPlano(html) {
  return String(html ?? "")
    .replace(/<\/(p|div|li|h3|h4|blockquote)>/gi, " ")
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/<[^>]*>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
}

/* Dias que faltan para una fecha (ISO), contados en dia calendario de Argentina. Negativo = ya paso. */
export function diasParaFecha(iso, ahora = new Date()) {
  if (!iso || Number.isNaN(new Date(iso).getTime())) return null;
  return diasEntre(hoyEnBuenosAires(ahora), hoyEnBuenosAires(new Date(iso)));
}

export function textoPlazo(dias) {
  if (dias === null || dias === undefined) return "";
  if (dias < 0) return dias === -1 ? "venció ayer" : `venció hace ${-dias} días`;
  if (dias === 0) return "vence hoy";
  return dias === 1 ? "falta 1 día" : `faltan ${dias} días`;
}

/* Porcentaje entero de una parte sobre el total (0 si no hay total). */
export const porcentaje = (parte, total) => (total ? Math.round((parte / total) * 100) : 0);

/* Bloque «Hoy» de Mis aulas: eventos del calendario que estan vigentes hoy, el proximo
   y las entregas de hoy. `eventos` son fechas verificadas del calendario escolar. */
export function armarHoy({ eventos = [], hoy, entregasHoy = [] }) {
  const orden = [...eventos].sort((a, b) => a.fechaInicio.localeCompare(b.fechaInicio));
  const vigentes = orden.filter((e) => ["hoy", "en_curso"].includes(estadoTemporal(e, hoy)));
  const proximo = orden.find((e) => estadoTemporal(e, hoy) === "proximo") ?? null;
  return { vigentes, proximo, entregasHoy, importantes: vigentes.length + entregasHoy.length, esFeriado: vigentes.some((e) => e.categoria === "feriado") };
}

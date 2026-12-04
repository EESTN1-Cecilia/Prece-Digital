/* Aula Prece (piloto): aulas por catedra con muro, trabajos, evaluaciones y notas.

   - Las aulas salen de las catedras que Direccion le asigno al docente; si no
     tiene ninguna, puede abrir un aula de prueba para conocer la herramienta.
   - Los alumnos son los del curso (o del grupo de taller) de la nomina.
   - Todo se guarda en las tablas aula_* (ver esquema.mjs). En el piloto las
     notas NO se pasan a la planilla oficial. */

import repositorio from "./repositorio.mjs";
import driveService from "./drive.service.mjs";
import { getStore } from "../../database/memory-store.mjs";
import studentRepository from "../students/students.repository.mjs";
import { DIVISIONES_CATALOGO, buscarDivision } from "../students/catalogo.mjs";
import { alcanceDe, claveCurso } from "../preceptor-assignments/alcance.mjs";
import { esMateriaDeTaller } from "../../../Shared/src/materias-taller.mjs";
import { MAX_HTML, htmlSeguro, textoVisible } from "../../../Shared/src/html-seguro.mjs";
import { ICONO_INICIAL, MAX_FRASE, MAX_NOMBRE, MOSTRAR_INICIAL, PORTADA_INICIAL, iconoValido, imagenValida, portadaValida } from "../../../Shared/src/aula-encabezado.mjs";
import { conflicto, errorDeValidacion, noEncontrado } from "../../utils/api-error.mjs";

const TIPOS_PUBLICACION = ["anuncio", "recordatorio", "pregunta", "material"];
const ESTADOS_TRABAJO = ["publicado", "cerrado"];
const MODALIDADES = ["en_linea", "presencial"];
const ESTADOS_EVALUACION = ["programada", "abierta", "cerrada"];
const TIPOS_PREGUNTA = ["opcion", "vf", "corta", "desarrollo"];
const CUENTA_PARA = ["1c", "2c", "intensificacion", "ninguna"];
const ESTADOS_NOTA = ["entregado", "tarde", "sin_entregar", "corregido"];

/* Adjuntos: 5 MB por archivo y hasta 5 por publicacion o trabajo. El tipo sale de la
   extension y se confirma con la firma del contenido (no se confia en lo que dice el navegador). */
export const MAX_ARCHIVO_BYTES = 5 * 1024 * 1024;
export const MAX_ARCHIVOS = 5;
const TIPOS_ARCHIVO = {
  pdf: { tipo: "application/pdf", firma: [0x25, 0x50, 0x44, 0x46] },
  doc: { tipo: "application/msword", firma: [0xd0, 0xcf, 0x11, 0xe0] },
  docx: { tipo: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", firma: [0x50, 0x4b] },
  xls: { tipo: "application/vnd.ms-excel", firma: [0xd0, 0xcf, 0x11, 0xe0] },
  xlsx: { tipo: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", firma: [0x50, 0x4b] },
  ppt: { tipo: "application/vnd.ms-powerpoint", firma: [0xd0, 0xcf, 0x11, 0xe0] },
  pptx: { tipo: "application/vnd.openxmlformats-officedocument.presentationml.presentation", firma: [0x50, 0x4b] },
  jpg: { tipo: "image/jpeg", firma: [0xff, 0xd8, 0xff] },
  jpeg: { tipo: "image/jpeg", firma: [0xff, 0xd8, 0xff] },
  png: { tipo: "image/png", firma: [0x89, 0x50, 0x4e, 0x47] },
  zip: { tipo: "application/zip", firma: [0x50, 0x4b] }
};
const CAMPOS_ARCHIVO = ["nombre", "tipo", "tamano", "publicacionId", "trabajoId", "driveId", "enlaceDrive"];

const emailDe = (user) => String(user?.email ?? "").trim().toLowerCase();
const soloDigitos = (valor) => String(valor ?? "").replace(/\D/g, "");

/* ---------- validacion ---------- */

function texto(valor, { campo, max, obligatorio = false }, errores) {
  const limpio = String(valor ?? "").trim();
  if (!limpio) {
    if (obligatorio) errores.push({ field: campo, message: "Completá este dato." });
    return null;
  }
  if (limpio.length > max) errores.push({ field: campo, message: `Puede tener hasta ${max} caracteres.` });
  return limpio;
}

function enLista(valor, lista, campo, errores, { porDefecto = null } = {}) {
  if (valor === undefined || valor === null || valor === "") return porDefecto;
  const limpio = String(valor).toLowerCase();
  if (!lista.includes(limpio)) errores.push({ field: campo, message: `Tiene que ser: ${lista.join(", ")}.` });
  return limpio;
}

function fecha(valor, campo, errores) {
  if (valor === undefined || valor === null || valor === "") return null;
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) {
    errores.push({ field: campo, message: "La fecha no es válida." });
    return null;
  }
  return d;
}

/* Fecha sin hora ("AAAA-MM-DD"), por ejemplo el «Para» de un recordatorio. */
function soloFecha(valor, campo, errores) {
  if (valor === undefined || valor === null || valor === "") return null;
  const limpio = String(valor).trim();
  const d = /^\d{4}-\d{2}-\d{2}$/.test(limpio) ? new Date(`${limpio}T00:00:00Z`) : null;
  if (!d || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== limpio) {
    errores.push({ field: campo, message: "La fecha no es válida." });
    return null;
  }
  return limpio;
}

function entero(valor, { campo, min, max }, errores) {
  if (valor === undefined || valor === null || valor === "") return null;
  const n = Number(valor);
  if (!Number.isInteger(n) || n < min || n > max) {
    errores.push({ field: campo, message: `Tiene que ser un número de ${min} a ${max}.` });
    return null;
  }
  return n;
}

function enlace(valor, errores) {
  const limpio = texto(valor, { campo: "enlace", max: 500 }, errores);
  if (limpio && !/^https?:\/\//i.test(limpio)) errores.push({ field: "enlace", message: "El enlace tiene que empezar con http:// o https://." });
  return limpio;
}

/* Texto con formato (muro y consignas): se guarda solo el HTML permitido. */
function textoConFormato(valor, { campo, obligatorio = false, mensaje }, errores) {
  const html = htmlSeguro(valor ?? "");
  const visible = textoVisible(html);
  if (obligatorio && !visible) {
    errores.push({ field: campo, message: mensaje ?? "Este campo es obligatorio." });
    return null;
  }
  if (html.length > MAX_HTML || visible.length > 8000) {
    errores.push({ field: campo, message: "El texto es demasiado largo (hasta 8.000 caracteres)." });
    return null;
  }
  return visible ? html : null;
}

const vistaArchivo = (a) => ({ id: String(a.id), nombre: a.nombre, tipo: a.tipo, tamano: Number(a.tamano), enlace: a.enlaceDrive ?? null });

/* Adjuntos que se van a vincular: del aula, sin vincular todavia y como mucho MAX_ARCHIVOS. */
async function archivosParaVincular(aula, ids, errores) {
  const lista = [...new Set((Array.isArray(ids) ? ids : []).map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0))];
  if (lista.length === 0) return [];
  if (lista.length > MAX_ARCHIVOS) {
    errores.push({ field: "archivoIds", message: `Podés adjuntar hasta ${MAX_ARCHIVOS} archivos.` });
    return [];
  }
  const encontrados = await repositorio.listar("archivos", { aulaId: aula.id, id: lista }, { campos: CAMPOS_ARCHIVO });
  if (encontrados.length !== lista.length || encontrados.some((a) => a.publicacionId || a.trabajoId)) {
    errores.push({ field: "archivoIds", message: "Algún archivo adjunto ya no está disponible. Volvé a subirlo." });
    return [];
  }
  return encontrados;
}

async function vincularArchivos(archivos, destino) {
  for (const archivo of archivos) await repositorio.actualizar("archivos", archivo.id, destino);
}

async function archivosDe(aula, campo) {
  const lista = await repositorio.listar("archivos", { aulaId: aula.id }, { campos: CAMPOS_ARCHIVO });
  const por = new Map();
  for (const archivo of lista) {
    const clave = archivo[campo];
    if (!clave) continue;
    if (!por.has(Number(clave))) por.set(Number(clave), []);
    por.get(Number(clave)).push(vistaArchivo(archivo));
  }
  return por;
}

function cortarSiHayErrores(errores) {
  if (errores.length > 0) throw errorDeValidacion(errores);
}

/* ---------- aulas ---------- */

function catedrasDelDocente(user) {
  const email = emailDe(user);
  return (getStore().catedras ?? []).filter((catedra) => catedra.profesor && (catedra.profesor.id === user.id || String(catedra.profesor.email ?? "").toLowerCase() === email));
}

async function sincronizarAulas(user) {
  const email = emailDe(user);
  const actuales = await repositorio.listar("aulas", { docenteEmail: email });
  /* catedra_id es texto en la tabla: se compara como texto para no duplicar aulas. */
  const porCatedra = new Map(actuales.filter((aula) => aula.catedraId).map((aula) => [String(aula.catedraId), aula]));
  const mismaMateria = (aula, anio, division, materia, grupoTaller) =>
    Number(aula.anio) === anio && String(aula.division) === division && String(aula.materia).trim().toLowerCase() === materia.toLowerCase() && (aula.grupoTaller ?? null) === (grupoTaller ?? null);
  for (const catedra of catedrasDelDocente(user)) {
    if (porCatedra.has(String(catedra.id))) continue;
    const materia = String(catedra.materia ?? "Materia").trim();
    const anio = Number(String(catedra.anio ?? "").replace(/\D/g, ""));
    if (!Number.isInteger(anio) || anio < 1 || anio > 7) continue;
    /* Si Direccion rearmo la grilla y la catedra cambio de id, el aula que ya existe (con todo lo publicado)
       se reengancha a la catedra nueva en vez de crear otra vacia al lado. */
    const division = soloDigitos(catedra.numDivision ?? catedra.division);
    const vigentes = new Set(catedrasDelDocente(user).map((c) => String(c.id)));
    const existente = actuales.find((aula) => mismaMateria(aula, anio, division, materia, catedra.grupoTaller) && !vigentes.has(String(aula.catedraId ?? "")));
    if (existente) {
      await repositorio.actualizar("aulas", existente.id, { catedraId: String(catedra.id), dePrueba: false });
      existente.catedraId = String(catedra.id);
      porCatedra.set(String(catedra.id), existente);
      continue;
    }
    const creada = await repositorio.crear("aulas", {
      docenteEmail: email,
      catedraId: String(catedra.id),
      anio,
      division: soloDigitos(catedra.numDivision ?? catedra.division),
      grupoTaller: catedra.grupoTaller ?? null,
      materia,
      tipo: catedra.grupoTaller || esMateriaDeTaller(anio, materia) ? "taller" : "aula",
      dePrueba: false
    });
    actuales.push(creada);
  }
  return actuales;
}

function alumnosDelAula(aula) {
  return studentRepository
    .all()
    .filter((alumno) => alumno.isActive && Number(alumno.curso) === Number(aula.anio) && soloDigitos(alumno.division) === String(aula.division))
    .filter((alumno) => !aula.grupoTaller || alumno.grupoTaller === aula.grupoTaller)
    .map((alumno) => ({ id: alumno.id, nombre: alumno.nombre, apellido: alumno.apellido, dni: alumno.dni ?? null, grupoTaller: alumno.grupoTaller ?? null }))
    .sort((a, b) => `${a.apellido} ${a.nombre}`.localeCompare(`${b.apellido} ${b.nombre}`, "es"));
}

function vistaAula(aula, extra = {}, { conImagenes = false } = {}) {
  const curso = buscarDivision(Number(aula.anio), String(aula.division));
  return {
    id: String(aula.id),
    materia: aula.materia,
    anio: aula.anio,
    division: aula.division,
    curso: `${aula.anio}° ${aula.division}`,
    grupoTaller: aula.grupoTaller ?? null,
    tipo: aula.tipo,
    turno: curso?.turno ?? null,
    orientacion: curso?.orientacion ?? null,
    dePrueba: Boolean(aula.dePrueba),
    encabezado: encabezadoDe(aula, { conImagenes }),
    ...extra
  };
}

const conDefecto = (valor, defecto) => (valor === null || valor === undefined ? defecto : Boolean(valor));

/* Encabezado que ven los alumnos: lo que eligio el docente o los valores por defecto. */
function encabezadoDe(aula, { conImagenes = true } = {}) {
  return {
    portadaImagen: conImagenes ? aula.portadaImagen || null : null,
    iconoImagen: conImagenes ? aula.iconoImagen || null : null,
    conPortadaPropia: Boolean(aula.portadaImagen),
    conIconoPropio: Boolean(aula.iconoImagen),
    icono: aula.icono && iconoValido(aula.icono) ? aula.icono : ICONO_INICIAL,
    portada: aula.portada && portadaValida(aula.portada) ? aula.portada : PORTADA_INICIAL,
    nombre: aula.nombreVisible || aula.materia,
    frase: aula.frase ?? "",
    mostrar: {
      docente: conDefecto(aula.muestraDocente, MOSTRAR_INICIAL.docente),
      curso: conDefecto(aula.muestraCurso, MOSTRAR_INICIAL.curso),
      companeros: conDefecto(aula.muestraCompaneros, MOSTRAR_INICIAL.companeros),
      vencimiento: conDefecto(aula.muestraVencimiento, MOSTRAR_INICIAL.vencimiento)
    }
  };
}

async function aulaPropia(user, aulaId) {
  const aula = await repositorio.buscar("aulas", aulaId);
  if (!aula || aula.docenteEmail !== emailDe(user)) throw noEncontrado("El aula");
  return aula;
}

async function propiaDeAula(entidad, id, aula) {
  const registro = await repositorio.buscar(entidad, id);
  if (!registro || String(registro.aulaId) !== String(aula.id)) throw noEncontrado("El elemento");
  return registro;
}

/* Cursos donde el docente puede abrir un aula de prueba: los de su alcance
   (catedras y cursos asignados). Sin alcance acotado (Direccion), todos. Asi el
   aula nunca muestra alumnos de un curso que no le corresponde. */
function cursosParaPrueba(user) {
  const alcance = alcanceDe(user);
  return DIVISIONES_CATALOGO
    .filter((d) => !alcance || alcance.has(claveCurso(d.anio, d.division)))
    .map((d) => ({ anio: d.anio, division: String(d.division), curso: `${d.anio}° ${d.division}` }));
}

/* ---------- notas y promedios ---------- */

function valoracion(nota) {
  if (nota === null || nota === undefined) return null;
  return Number(nota) >= 7 ? "TEA" : "TEP";
}

/* Promedio ponderado de las actividades con nota. "Sin entregar" cuenta como 1. */
function promedioDe(alumnoId, actividades, notas) {
  let suma = 0;
  let pesos = 0;
  for (const actividad of actividades) {
    const registro = notas.find((n) => n.alumnoId === alumnoId && n.actividadTipo === actividad.tipo && Number(n.actividadId) === Number(actividad.id));
    if (!registro) continue;
    const valor = registro.estado === "sin_entregar" ? 1 : registro.nota === null || registro.nota === undefined ? null : Number(registro.nota);
    if (valor === null) continue;
    const peso = Number(actividad.peso) > 0 ? Number(actividad.peso) : 1;
    suma += valor * peso;
    pesos += peso;
  }
  return pesos > 0 ? Math.round((suma / pesos) * 10) / 10 : null;
}

async function actividadesConNota(aula) {
  const [trabajos, evaluaciones] = await Promise.all([
    repositorio.listar("trabajos", { aulaId: aula.id }),
    repositorio.listar("evaluaciones", { aulaId: aula.id })
  ]);
  return [
    ...trabajos.filter((t) => t.conNota).map((t) => ({ tipo: "trabajo", id: t.id, titulo: t.titulo, fecha: t.venceEn, peso: t.peso, estado: t.estado })),
    ...evaluaciones.map((e) => ({ tipo: "evaluacion", id: e.id, titulo: e.titulo, fecha: e.fecha, peso: e.peso, estado: e.estado }))
  ].sort((a, b) => String(a.fecha ?? "9999").localeCompare(String(b.fecha ?? "9999")) || a.id - b.id);
}

/* ---------- servicio ---------- */

const aulaService = {
  async misAulas(user) {
    const aulas = await sincronizarAulas(user);
    const vistas = [];
    for (const aula of aulas) {
      const [trabajos, publicaciones, evaluaciones, notas] = await Promise.all([
        repositorio.listar("trabajos", { aulaId: aula.id }),
        repositorio.listar("publicaciones", { aulaId: aula.id }),
        repositorio.listar("evaluaciones", { aulaId: aula.id }),
        repositorio.listar("notas", { aulaId: aula.id })
      ]);
      const abiertos = trabajos.filter((t) => t.estado === "publicado");
      /* Proximo: el primer vencimiento que todavia no paso. */
      const ahora = new Date().toISOString();
      const proximo = abiertos.filter((t) => t.venceEn && t.venceEn >= ahora).sort((a, b) => a.venceEn.localeCompare(b.venceEn))[0] ?? null;
      vistas.push(vistaAula(aula, {
        alumnos: alumnosDelAula(aula).length,
        trabajosAbiertos: abiertos.length,
        publicaciones: publicaciones.length,
        evaluaciones: evaluaciones.length,
        /* Entregas sin nota todavia. */
        paraCorregir: notas.filter((n) => (n.estado === "entregado" || n.estado === "tarde") && (n.nota === null || n.nota === undefined)).length,
        proximo: proximo ? { titulo: proximo.titulo, venceEn: proximo.venceEn } : null
      }));
    }
    return { statusCode: 200, body: { data: vistas, cursosParaPrueba: cursosParaPrueba(user), almacenamiento: repositorio.motor } };
  },

  async crearAulaDePrueba(user, body) {
    const errores = [];
    const anio = entero(body?.anio ?? body?.curso, { campo: "anio", min: 1, max: 7 }, errores);
    const division = soloDigitos(body?.division);
    const materia = texto(body?.materia, { campo: "materia", max: 120, obligatorio: true }, errores);
    if (anio && !buscarDivision(anio, division)) errores.push({ field: "division", message: `La división ${division || "(vacía)"} no existe en ${anio}° año.` });
    else if (anio && !cursosParaPrueba(user).some((c) => c.anio === anio && c.division === division)) errores.push({ field: "division", message: `${anio}° ${division} no es uno de tus cursos. Elegí un curso que tengas asignado.` });
    cortarSiHayErrores(errores);
    const aula = await repositorio.crear("aulas", {
      docenteEmail: emailDe(user), catedraId: null, anio, division, grupoTaller: null, materia,
      tipo: esMateriaDeTaller(anio, materia) ? "taller" : "aula", dePrueba: true
    });
    return { statusCode: 201, body: { data: vistaAula(aula, { alumnos: alumnosDelAula(aula).length }) } };
  },

  async detalle(user, aulaId) {
    const aula = await aulaPropia(user, aulaId);
    const alumnos = alumnosDelAula(aula);
    return { statusCode: 200, body: { data: vistaAula(aula, { alumnos: alumnos.length, docente: user.displayName ?? user.email }, { conImagenes: true }) } };
  },

  async personas(user, aulaId) {
    const aula = await aulaPropia(user, aulaId);
    const alumnos = alumnosDelAula(aula);
    const [actividades, notas] = await Promise.all([actividadesConNota(aula), repositorio.listar("notas", { aulaId: aula.id })]);
    const cerradas = actividades.filter((a) => a.estado === "cerrado" || a.estado === "cerrada").length;
    const data = alumnos.map((alumno) => {
      const propias = notas.filter((n) => n.alumnoId === alumno.id);
      const promedio = promedioDe(alumno.id, actividades, notas);
      return {
        ...alumno,
        entregas: propias.filter((n) => n.estado !== "sin_entregar").length,
        sinEntregar: propias.filter((n) => n.estado === "sin_entregar").length,
        actividades: actividades.length,
        promedio,
        valoracion: valoracion(promedio),
        enRiesgo: (promedio !== null && promedio < 6) || propias.filter((n) => n.estado === "sin_entregar").length >= 2
      };
    });
    return { statusCode: 200, body: { data, actividadesCerradas: cerradas } };
  },

  /* ---- Muro ---- */
  async muro(user, aulaId) {
    const aula = await aulaPropia(user, aulaId);
    const publicaciones = await repositorio.listar("publicaciones", { aulaId: aula.id });
    const opciones = await repositorio.listar("opcionesPublicacion", { publicacionId: publicaciones.filter((p) => p.tipo === "pregunta").map((p) => p.id) }, { orden: "orden" });
    const adjuntos = await archivosDe(aula, "publicacionId");
    const data = publicaciones
      .map((p) => ({ ...p, id: String(p.id), texto: htmlSeguro(p.texto), opciones: opciones.filter((o) => o.publicacionId === p.id).map((o) => o.texto), archivos: adjuntos.get(Number(p.id)) ?? [] }))
      .sort((a, b) => Number(b.fijada) - Number(a.fijada) || (a.orden ?? 0) - (b.orden ?? 0) || String(b.creadoEn).localeCompare(String(a.creadoEn)));
    return { statusCode: 200, body: { data } };
  },

  async publicar(user, aulaId, body) {
    const aula = await aulaPropia(user, aulaId);
    const errores = [];
    const tipo = enLista(body?.tipo, TIPOS_PUBLICACION, "tipo", errores, { porDefecto: "anuncio" });
    const titulo = texto(body?.titulo, { campo: "titulo", max: 200 }, errores);
    const cuerpo = textoConFormato(body?.texto, { campo: "texto", obligatorio: true, mensaje: "Escribí algo para publicar." }, errores);
    const link = enlace(body?.enlace, errores);
    const archivos = await archivosParaVincular(aula, body?.archivoIds, errores);
    const opciones = tipo === "pregunta" ? (Array.isArray(body?.opciones) ? body.opciones : []).map((o) => String(o ?? "").trim()).filter(Boolean) : [];
    if (tipo === "pregunta" && (opciones.length < 2 || opciones.length > 6)) errores.push({ field: "opciones", message: "Una pregunta rápida lleva de 2 a 6 opciones." });
    if (opciones.some((o) => o.length > 200)) errores.push({ field: "opciones", message: "Cada opción puede tener hasta 200 caracteres." });
    const paraFecha = tipo === "recordatorio" ? soloFecha(body?.paraFecha, "paraFecha", errores) : null;
    cortarSiHayErrores(errores);
    /* Las nuevas van arriba: su orden manual es uno menos que el mas alto del aula. */
    const existentes = await repositorio.listar("publicaciones", { aulaId: aula.id });
    const orden = existentes.reduce((minimo, p) => Math.min(minimo, p.orden ?? 0), 0) - 1;
    const publicacion = await repositorio.crear("publicaciones", { aulaId: aula.id, tipo, titulo, texto: cuerpo, enlace: link, fijada: Boolean(body?.fijada), autorEmail: emailDe(user), orden, paraFecha });
    for (const [orden, textoOpcion] of opciones.entries()) {
      await repositorio.crear("opcionesPublicacion", { publicacionId: publicacion.id, orden, texto: textoOpcion });
    }
    await vincularArchivos(archivos, { publicacionId: publicacion.id });
    return { statusCode: 201, body: { data: { ...publicacion, id: String(publicacion.id), opciones, archivos: archivos.map(vistaArchivo) } } };
  },

  async editarPublicacion(user, aulaId, publicacionId, body) {
    const aula = await aulaPropia(user, aulaId);
    const actual = await propiaDeAula("publicaciones", publicacionId, aula);
    const errores = [];
    const cambios = {};
    if (body?.fijada !== undefined) cambios.fijada = Boolean(body.fijada);
    /* Lo que cambia el contenido deja la marca «Editado» con la hora del servidor. */
    let editada = false;
    if (body?.titulo !== undefined) {
      cambios.titulo = texto(body.titulo, { campo: "titulo", max: 200 }, errores);
      editada = true;
    }
    if (body?.texto !== undefined) {
      cambios.texto = textoConFormato(body.texto, { campo: "texto", obligatorio: true, mensaje: "La publicación necesita un texto." }, errores);
      editada = true;
    }
    if (body?.enlace !== undefined) {
      cambios.enlace = enlace(body.enlace, errores);
      editada = true;
    }
    if (body?.paraFecha !== undefined) {
      cambios.paraFecha = actual.tipo === "recordatorio" ? soloFecha(body.paraFecha, "paraFecha", errores) : null;
      editada = true;
    }
    cortarSiHayErrores(errores);
    if (editada) cambios.editadoEn = new Date();
    const actualizada = await repositorio.actualizar("publicaciones", publicacionId, cambios);
    return { statusCode: 200, body: { data: { ...actualizada, id: String(actualizada.id) } } };
  },

  /* Orden manual del muro: `ids` es la lista completa de publicaciones, de arriba hacia abajo. */
  async ordenarMuro(user, aulaId, body) {
    const aula = await aulaPropia(user, aulaId);
    const propias = await repositorio.listar("publicaciones", { aulaId: aula.id });
    const ids = Array.isArray(body?.ids) ? body.ids.map(String) : [];
    const conocidas = new Set(propias.map((p) => String(p.id)));
    if (!ids.length || new Set(ids).size !== ids.length || ids.some((id) => !conocidas.has(id))) {
      throw errorDeValidacion([{ field: "ids", message: "La lista de publicaciones no es válida." }]);
    }
    for (const [posicion, id] of ids.entries()) {
      const publicacion = propias.find((p) => String(p.id) === id);
      if ((publicacion.orden ?? 0) !== posicion) await repositorio.actualizar("publicaciones", id, { orden: posicion });
    }
    return { statusCode: 200, body: { data: { ids } } };
  },

  async editarEncabezado(user, aulaId, body) {
    const aula = await aulaPropia(user, aulaId);
    const errores = [];
    const cambios = {};
    if (body?.icono !== undefined) {
      if (!iconoValido(body.icono)) errores.push({ field: "icono", message: "Elegí un ícono de la lista." });
      else cambios.icono = body.icono;
    }
    if (body?.portada !== undefined) {
      if (!portadaValida(body.portada)) errores.push({ field: "portada", message: "Elegí una portada de la lista." });
      else cambios.portada = body.portada;
    }
    for (const [campo, columna] of [["portadaImagen", "portadaImagen"], ["iconoImagen", "iconoImagen"]]) {
      if (body?.[campo] === undefined) continue;
      if (body[campo] === null) cambios[columna] = null;
      else if (!imagenValida(body[campo])) errores.push({ field: campo, message: "La imagen debe ser PNG, JPG o WebP y pesar poco: probá con otra." });
      else cambios[columna] = body[campo];
    }
    if (body?.nombre !== undefined) {
      const nombre = texto(body.nombre, { campo: "nombre", max: MAX_NOMBRE }, errores);
      cambios.nombreVisible = nombre && nombre !== aula.materia ? nombre : null;
    }
    if (body?.frase !== undefined) cambios.frase = texto(body.frase, { campo: "frase", max: MAX_FRASE }, errores);
    if (body?.mostrar !== undefined) {
      for (const [clave, columna] of [["docente", "muestraDocente"], ["curso", "muestraCurso"], ["companeros", "muestraCompaneros"], ["vencimiento", "muestraVencimiento"]]) {
        if (body.mostrar?.[clave] !== undefined) cambios[columna] = Boolean(body.mostrar[clave]);
      }
    }
    cortarSiHayErrores(errores);
    const actualizada = await repositorio.actualizar("aulas", aula.id, cambios);
    return { statusCode: 200, body: { data: encabezadoDe(actualizada) } };
  },

  async borrarPublicacion(user, aulaId, publicacionId) {
    const aula = await aulaPropia(user, aulaId);
    await propiaDeAula("publicaciones", publicacionId, aula);
    await repositorio.borrar("publicaciones", publicacionId);
    return { statusCode: 200, body: { data: { id: String(publicacionId), eliminada: true } } };
  },

  /* ---- Trabajos ---- */
  async trabajos(user, aulaId) {
    const aula = await aulaPropia(user, aulaId);
    const [trabajos, notas] = await Promise.all([repositorio.listar("trabajos", { aulaId: aula.id }), repositorio.listar("notas", { aulaId: aula.id, actividadTipo: "trabajo" })]);
    const total = alumnosDelAula(aula).length;
    const adjuntos = await archivosDe(aula, "trabajoId");
    const data = trabajos.map((t) => {
      const propias = notas.filter((n) => Number(n.actividadId) === t.id);
      return {
        ...t,
        id: String(t.id),
        consigna: htmlSeguro(t.consigna),
        archivos: adjuntos.get(Number(t.id)) ?? [],
        alumnos: total,
        entregados: propias.filter((n) => ["entregado", "corregido"].includes(n.estado)).length,
        tarde: propias.filter((n) => n.estado === "tarde").length,
        sinEntregar: propias.filter((n) => n.estado === "sin_entregar").length,
        corregidos: propias.filter((n) => n.nota !== null && n.nota !== undefined).length
      };
    }).sort((a, b) => String(a.unidad ?? "").localeCompare(String(b.unidad ?? ""), "es") || String(b.creadoEn).localeCompare(String(a.creadoEn)));
    return { statusCode: 200, body: { data } };
  },

  async crearTrabajo(user, aulaId, body) {
    const aula = await aulaPropia(user, aulaId);
    const errores = [];
    const datos = {
      aulaId: aula.id,
      unidad: texto(body?.unidad, { campo: "unidad", max: 120 }, errores),
      titulo: texto(body?.titulo, { campo: "titulo", max: 200, obligatorio: true }, errores),
      consigna: textoConFormato(body?.consigna, { campo: "consigna", obligatorio: true, mensaje: "Escribí la consigna." }, errores),
      enlace: enlace(body?.enlace, errores),
      venceEn: fecha(body?.venceEn, "venceEn", errores),
      conNota: body?.conNota === undefined ? true : Boolean(body.conNota),
      cuentaPara: enLista(body?.cuentaPara, CUENTA_PARA, "cuentaPara", errores, { porDefecto: "2c" }),
      peso: entero(body?.peso, { campo: "peso", min: 1, max: 100 }, errores) ?? 1,
      estado: "publicado"
    };
    const archivos = await archivosParaVincular(aula, body?.archivoIds, errores);
    cortarSiHayErrores(errores);
    const trabajo = await repositorio.crear("trabajos", datos);
    await vincularArchivos(archivos, { trabajoId: trabajo.id });
    return { statusCode: 201, body: { data: { ...trabajo, id: String(trabajo.id), archivos: archivos.map(vistaArchivo) } } };
  },

  async editarTrabajo(user, aulaId, trabajoId, body) {
    const aula = await aulaPropia(user, aulaId);
    await propiaDeAula("trabajos", trabajoId, aula);
    const errores = [];
    const cambios = {
      estado: enLista(body?.estado, ESTADOS_TRABAJO, "estado", errores, { porDefecto: undefined }) ?? undefined,
      titulo: body?.titulo !== undefined ? texto(body.titulo, { campo: "titulo", max: 200, obligatorio: true }, errores) : undefined,
      venceEn: body?.venceEn !== undefined ? fecha(body.venceEn, "venceEn", errores) : undefined
    };
    cortarSiHayErrores(errores);
    const actualizado = await repositorio.actualizar("trabajos", trabajoId, cambios);
    return { statusCode: 200, body: { data: { ...actualizado, id: String(actualizado.id) } } };
  },

  async borrarTrabajo(user, aulaId, trabajoId) {
    const aula = await aulaPropia(user, aulaId);
    await propiaDeAula("trabajos", trabajoId, aula);
    await repositorio.borrar("trabajos", trabajoId);
    return { statusCode: 200, body: { data: { id: String(trabajoId), eliminado: true } } };
  },

  /* ---- Evaluaciones ---- */
  async evaluaciones(user, aulaId) {
    const aula = await aulaPropia(user, aulaId);
    const [evaluaciones, notas] = await Promise.all([repositorio.listar("evaluaciones", { aulaId: aula.id }), repositorio.listar("notas", { aulaId: aula.id, actividadTipo: "evaluacion" })]);
    const preguntas = await repositorio.listar("preguntas", { evaluacionId: evaluaciones.map((e) => e.id) });
    const data = evaluaciones.map((e) => {
      const propias = notas.filter((n) => Number(n.actividadId) === e.id && n.nota !== null && n.nota !== undefined).map((n) => Number(n.nota));
      const distribucion = Array.from({ length: 10 }, (_, i) => propias.filter((nota) => Math.round(nota) === i + 1).length);
      return {
        ...e,
        id: String(e.id),
        preguntas: preguntas.filter((p) => p.evaluacionId === e.id).length,
        puntos: preguntas.filter((p) => p.evaluacionId === e.id).reduce((s, p) => s + Number(p.puntos), 0),
        calificados: propias.length,
        promedio: propias.length ? Math.round((propias.reduce((s, n) => s + n, 0) / propias.length) * 10) / 10 : null,
        aprobados: propias.filter((n) => n >= 7).length,
        distribucion
      };
    }).sort((a, b) => String(b.fecha ?? "").localeCompare(String(a.fecha ?? "")));
    return { statusCode: 200, body: { data } };
  },

  async crearEvaluacion(user, aulaId, body) {
    const aula = await aulaPropia(user, aulaId);
    const errores = [];
    const datos = {
      aulaId: aula.id,
      titulo: texto(body?.titulo, { campo: "titulo", max: 200, obligatorio: true }, errores),
      modalidad: enLista(body?.modalidad, MODALIDADES, "modalidad", errores, { porDefecto: "en_linea" }),
      fecha: fecha(body?.fecha, "fecha", errores),
      duracionMin: entero(body?.duracionMin, { campo: "duracionMin", min: 5, max: 240 }, errores),
      cuentaPara: enLista(body?.cuentaPara, CUENTA_PARA, "cuentaPara", errores, { porDefecto: "2c" }),
      peso: entero(body?.peso, { campo: "peso", min: 1, max: 100 }, errores) ?? 1,
      estado: "programada"
    };
    const preguntas = Array.isArray(body?.preguntas) ? body.preguntas : [];
    if (datos.modalidad === "en_linea" && preguntas.length === 0) errores.push({ field: "preguntas", message: "Una evaluación en línea necesita al menos una pregunta." });
    if (preguntas.length > 60) errores.push({ field: "preguntas", message: "Hasta 60 preguntas por evaluación." });
    const limpias = preguntas.map((p, i) => {
      const campo = `preguntas[${i}]`;
      const tipo = enLista(p?.tipo, TIPOS_PREGUNTA, `${campo}.tipo`, errores, { porDefecto: "opcion" });
      const enunciado = texto(p?.enunciado, { campo: `${campo}.enunciado`, max: 2000, obligatorio: true }, errores);
      const puntos = entero(p?.puntos, { campo: `${campo}.puntos`, min: 1, max: 100 }, errores) ?? 1;
      let opciones = [];
      if (tipo === "vf") opciones = [{ texto: "Verdadero", correcta: p?.respuesta !== false }, { texto: "Falso", correcta: p?.respuesta === false }];
      if (tipo === "opcion") {
        opciones = (Array.isArray(p?.opciones) ? p.opciones : []).map((o) => ({ texto: String(o?.texto ?? "").trim(), correcta: Boolean(o?.correcta) })).filter((o) => o.texto);
        if (opciones.length < 2) errores.push({ field: `${campo}.opciones`, message: "Una pregunta de opción múltiple lleva al menos 2 opciones." });
        if (!opciones.some((o) => o.correcta)) errores.push({ field: `${campo}.opciones`, message: "Marcá cuál es la opción correcta." });
      }
      return { tipo, enunciado, puntos, opciones };
    });
    cortarSiHayErrores(errores);
    const evaluacion = await repositorio.crear("evaluaciones", datos);
    for (const [orden, pregunta] of limpias.entries()) {
      const creada = await repositorio.crear("preguntas", { evaluacionId: evaluacion.id, orden, tipo: pregunta.tipo, enunciado: pregunta.enunciado, puntos: pregunta.puntos });
      for (const [ordenOpcion, opcion] of pregunta.opciones.entries()) {
        await repositorio.crear("opciones", { preguntaId: creada.id, orden: ordenOpcion, texto: opcion.texto, correcta: opcion.correcta });
      }
    }
    return { statusCode: 201, body: { data: { ...evaluacion, id: String(evaluacion.id), preguntas: limpias.length } } };
  },

  async detalleEvaluacion(user, aulaId, evaluacionId) {
    const aula = await aulaPropia(user, aulaId);
    const evaluacion = await propiaDeAula("evaluaciones", evaluacionId, aula);
    const preguntas = await repositorio.listar("preguntas", { evaluacionId: evaluacion.id }, { orden: "orden" });
    const opciones = await repositorio.listar("opciones", { preguntaId: preguntas.map((p) => p.id) }, { orden: "orden" });
    return {
      statusCode: 200,
      body: { data: { ...evaluacion, id: String(evaluacion.id), preguntas: preguntas.map((p) => ({ ...p, id: String(p.id), opciones: opciones.filter((o) => o.preguntaId === p.id).map((o) => ({ texto: o.texto, correcta: Boolean(o.correcta) })) })) } }
    };
  },

  async editarEvaluacion(user, aulaId, evaluacionId, body) {
    const aula = await aulaPropia(user, aulaId);
    await propiaDeAula("evaluaciones", evaluacionId, aula);
    const errores = [];
    const estado = enLista(body?.estado, ESTADOS_EVALUACION, "estado", errores);
    cortarSiHayErrores(errores);
    const actualizada = await repositorio.actualizar("evaluaciones", evaluacionId, { estado: estado ?? undefined });
    return { statusCode: 200, body: { data: { ...actualizada, id: String(actualizada.id) } } };
  },

  async borrarEvaluacion(user, aulaId, evaluacionId) {
    const aula = await aulaPropia(user, aulaId);
    await propiaDeAula("evaluaciones", evaluacionId, aula);
    await repositorio.borrar("evaluaciones", evaluacionId);
    return { statusCode: 200, body: { data: { id: String(evaluacionId), eliminada: true } } };
  },

  /* ---- Calificaciones ---- */
  async calificaciones(user, aulaId) {
    const aula = await aulaPropia(user, aulaId);
    const alumnos = alumnosDelAula(aula);
    const [actividades, notas] = await Promise.all([actividadesConNota(aula), repositorio.listar("notas", { aulaId: aula.id })]);
    const filas = alumnos.map((alumno) => {
      const promedio = promedioDe(alumno.id, actividades, notas);
      return {
        alumno,
        notas: Object.fromEntries(actividades.map((a) => {
          const registro = notas.find((n) => n.alumnoId === alumno.id && n.actividadTipo === a.tipo && Number(n.actividadId) === a.id);
          return [`${a.tipo}-${a.id}`, registro ? { estado: registro.estado, nota: registro.nota === null || registro.nota === undefined ? null : Number(registro.nota), devolucion: registro.devolucion ?? null } : null];
        })),
        promedio,
        valoracion: valoracion(promedio)
      };
    });
    return { statusCode: 200, body: { data: { actividades: actividades.map((a) => ({ ...a, id: String(a.id), clave: `${a.tipo}-${a.id}` })), filas } } };
  },

  async guardarNota(user, aulaId, body) {
    const aula = await aulaPropia(user, aulaId);
    const errores = [];
    const alumnoId = String(body?.alumnoId ?? "");
    if (!alumnosDelAula(aula).some((a) => a.id === alumnoId)) errores.push({ field: "alumnoId", message: "El alumno no es de esta aula." });
    const actividadTipo = enLista(body?.actividadTipo, ["trabajo", "evaluacion"], "actividadTipo", errores);
    const actividadId = Number(body?.actividadId);
    const estado = enLista(body?.estado, ESTADOS_NOTA, "estado", errores, { porDefecto: "corregido" });
    let nota = null;
    if (body?.nota !== undefined && body?.nota !== null && body?.nota !== "") {
      nota = Number(String(body.nota).replace(",", "."));
      if (!Number.isFinite(nota) || nota < 1 || nota > 10) errores.push({ field: "nota", message: "La nota va de 1 a 10." });
    }
    /* La devolucion lleva formato (mini editor): se guarda solo el HTML permitido y hasta 2.000 caracteres visibles. */
    const devolucion = textoConFormato(body?.devolucion, { campo: "devolucion" }, errores);
    if (devolucion && textoVisible(devolucion).length > 2000) errores.push({ field: "devolucion", message: "La devolución admite hasta 2.000 caracteres." });
    cortarSiHayErrores(errores);
    const entidad = actividadTipo === "trabajo" ? "trabajos" : "evaluaciones";
    await propiaDeAula(entidad, actividadId, aula);
    const [existente] = await repositorio.listar("notas", { aulaId: aula.id, alumnoId, actividadTipo, actividadId });
    const campos = { estado: estado === "sin_entregar" ? "sin_entregar" : nota !== null ? "corregido" : estado, nota: estado === "sin_entregar" ? null : nota, devolucion };
    const registro = existente
      ? await repositorio.actualizar("notas", existente.id, campos)
      : await repositorio.crear("notas", { aulaId: aula.id, alumnoId, actividadTipo, actividadId, ...campos });
    return { statusCode: 200, body: { data: { ...registro, id: String(registro.id), valoracion: valoracion(registro.nota) } } };
  },

  /* ---- Adjuntos ---- */
  async subirArchivo(user, aulaId, body) {
    const aula = await aulaPropia(user, aulaId);
    const errores = [];
    const nombre = String(body?.nombre ?? "").replace(/[\\/:*?"<>|\u0000-\u001f]/g, "_").trim().slice(0, 200);
    const extension = nombre.includes(".") ? nombre.split(".").pop().toLowerCase() : "";
    const permitido = TIPOS_ARCHIVO[extension];
    if (!nombre) errores.push({ field: "nombre", message: "El archivo necesita un nombre." });
    else if (!permitido) errores.push({ field: "nombre", message: "Tipo de archivo no permitido. Subí PDF, Word, Excel, PowerPoint, JPG, PNG o ZIP." });
    const dataUrl = typeof body?.dataUrl === "string" ? body.dataUrl : "";
    const coma = dataUrl.indexOf(",");
    const contenido = dataUrl.startsWith("data:") && coma > 0 ? Buffer.from(dataUrl.slice(coma + 1), "base64") : null;
    if (!contenido || contenido.length === 0) errores.push({ field: "dataUrl", message: "El archivo está vacío o no se pudo leer." });
    else if (contenido.length > MAX_ARCHIVO_BYTES) errores.push({ field: "dataUrl", message: "El archivo supera el máximo de 5 MB." });
    else if (permitido && !permitido.firma.every((byte, i) => contenido[i] === byte)) errores.push({ field: "dataUrl", message: `El contenido no corresponde a un archivo .${extension}.` });
    cortarSiHayErrores(errores);
    /* El archivo se guarda en el Drive del docente; en Prece quedan solo el nombre, el tamano y el enlace. */
    if (!(await driveService.estaConectado(emailDe(user)))) throw conflicto("Conectá tu Google Drive para adjuntar archivos.");
    const { driveId, enlace } = await driveService.subir(emailDe(user), { nombre, tipo: permitido.tipo, contenido });
    const archivo = await repositorio.crear("archivos", { aulaId: aula.id, nombre, tipo: permitido.tipo, tamano: contenido.length, contenido: null, driveId, enlaceDrive: enlace, autorEmail: emailDe(user), publicacionId: null, trabajoId: null });
    return { statusCode: 201, body: { data: vistaArchivo(archivo) } };
  },

  async descargarArchivo(user, aulaId, archivoId) {
    const aula = await aulaPropia(user, aulaId);
    const archivo = await propiaDeAula("archivos", archivoId, aula);
    if (archivo.driveId) return { statusCode: 200, body: { data: vistaArchivo(archivo) } };
    const contenido = Buffer.isBuffer(archivo.contenido) ? archivo.contenido : Buffer.from(archivo.contenido ?? []);
    return { statusCode: 200, body: { data: { ...vistaArchivo(archivo), dataUrl: `data:${archivo.tipo};base64,${contenido.toString("base64")}` } } };
  },

  /* Solo se quita un adjunto que todavia no se publico (el que el docente saca antes de publicar). */
  async borrarArchivo(user, aulaId, archivoId) {
    const aula = await aulaPropia(user, aulaId);
    const archivo = await propiaDeAula("archivos", archivoId, aula);
    if (archivo.publicacionId || archivo.trabajoId) throw conflicto("El archivo ya está publicado: borrá la publicación o el trabajo.");
    if (archivo.driveId) await driveService.quitar(emailDe(user), archivo.driveId);
    await repositorio.borrar("archivos", archivoId);
    return { statusCode: 200, body: { data: { id: String(archivoId), eliminado: true } } };
  },

  async estado() {
    return { statusCode: 200, body: { data: await repositorio.estado() } };
  }
};

export default aulaService;

/* Materias por curso en memoria: SOLO para pruebas y desarrollo local sin SQL
   Server. En produccion (DB_CLIENT=sqlserver) se usa el repositorio de SQL Server
   y este no se carga, asi que nada de esto termina en tablas JSON (ps_*). */

import { buscarDivision } from "../students/catalogo.mjs";

let secuencia = 0;
const filas = new Map();

function clave(texto) {
  return String(texto ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().trim();
}

function errorConCodigo(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

function copia(registro) {
  return registro ? { ...registro } : null;
}

const repositorioMemoria = {
  motor: "memoria",

  async preparar() {},

  async listar({ anio = null, division = null } = {}) {
    return [...filas.values()]
      .filter((item) => item.activo)
      .filter((item) => anio === null || item.anio === Number(anio))
      .filter((item) => division === null || item.division === String(division))
      .sort((a, b) => a.anio - b.anio || a.division.localeCompare(b.division) || a.orden - b.orden || a.materia.localeCompare(b.materia, "es"))
      .map(copia);
  },

  async buscar(id) {
    return copia(filas.get(String(id)));
  },

  async crear({ anio, division, materia, tipo, area = null, orden = 0, horasSemanales = null }) {
    if (!buscarDivision(Number(anio), String(division))) throw errorConCodigo("CURSO_INEXISTENTE", `El curso ${anio}° ${division} no existe.`);
    const repetida = [...filas.values()].some((item) => item.activo && item.anio === Number(anio) && item.division === String(division) && clave(item.materia) === clave(materia));
    if (repetida) throw errorConCodigo("DUPLICADO", `${materia} ya está cargada en ${anio}° ${division}.`);
    secuencia += 1;
    const ahora = new Date().toISOString();
    const registro = {
      id: String(secuencia),
      anio: Number(anio),
      division: String(division),
      materiaId: clave(materia),
      materia,
      tipo,
      area,
      orden: Number(orden) || 0,
      horasSemanales,
      activo: true,
      creadoEn: ahora,
      actualizadoEn: ahora
    };
    filas.set(registro.id, registro);
    return copia(registro);
  },

  async actualizar(id, cambios) {
    const registro = filas.get(String(id));
    if (!registro || !registro.activo) return copia(registro);
    for (const campo of ["tipo", "area", "orden", "horasSemanales", "materia"]) {
      if (cambios[campo] !== undefined) registro[campo] = cambios[campo];
    }
    if (cambios.materia !== undefined) registro.materiaId = clave(cambios.materia);
    registro.actualizadoEn = new Date().toISOString();
    return copia(registro);
  },

  async desactivar(id) {
    const registro = filas.get(String(id));
    if (registro) {
      registro.activo = false;
      registro.actualizadoEn = new Date().toISOString();
    }
    return copia(registro);
  },

  async estado() {
    const activas = [...filas.values()].filter((item) => item.activo);
    return { motor: "memoria", tabla: null, total: activas.length, cursos: new Set(activas.map((item) => `${item.anio}-${item.division}`)).size };
  },

  /* Solo para tests. */
  vaciar() {
    filas.clear();
    secuencia = 0;
  }
};

export default repositorioMemoria;

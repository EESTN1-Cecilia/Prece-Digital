/* Aula Prece en memoria: SOLO para pruebas y desarrollo sin SQL Server. En
   produccion (DB_CLIENT=sqlserver) se usa aula.repository.sqlserver.mjs. */

import { TABLAS } from "./esquema.mjs";

const datos = new Map(Object.keys(TABLAS).map((nombre) => [nombre, new Map()]));
let secuencia = 0;

function copia(registro) {
  return registro ? { ...registro } : null;
}

function coincide(registro, filtros) {
  return Object.entries(filtros).every(([campo, valor]) => (Array.isArray(valor) ? valor.map(String).includes(String(registro[campo])) : String(registro[campo]) === String(valor)));
}

const repositorioMemoria = {
  motor: "memoria",

  async preparar() {},

  async crear(entidad, campos) {
    secuencia += 1;
    const ahora = new Date().toISOString();
    const registro = { id: secuencia, ...campos, activo: true, creadoEn: ahora, actualizadoEn: ahora };
    datos.get(entidad).set(registro.id, registro);
    return copia(registro);
  },

  async listar(entidad, filtros = {}, { orden = "id", campos = null } = {}) {
    const elegir = (registro) => (campos ? Object.fromEntries(["id", ...campos].map((campo) => [campo, registro[campo]])) : registro);
    return [...datos.get(entidad).values()]
      .filter((registro) => registro.activo && coincide(registro, filtros))
      .sort((a, b) => (a[orden] > b[orden] ? 1 : a[orden] < b[orden] ? -1 : a.id - b.id))
      .map((registro) => copia(elegir(registro)));
  },

  async buscar(entidad, id) {
    const registro = datos.get(entidad).get(Number(id));
    return registro && registro.activo ? copia(registro) : null;
  },

  async actualizar(entidad, id, cambios) {
    const registro = datos.get(entidad).get(Number(id));
    if (!registro || !registro.activo) return null;
    Object.assign(registro, cambios, { actualizadoEn: new Date().toISOString() });
    return copia(registro);
  },

  async borrar(entidad, id) {
    const registro = datos.get(entidad).get(Number(id));
    if (registro) registro.activo = false;
  },

  async estado() {
    return { motor: "memoria", tablas: Object.fromEntries([...datos].map(([nombre, mapa]) => [TABLAS[nombre].tabla, [...mapa.values()].filter((r) => r.activo).length])) };
  },

  /* Solo para tests. */
  vaciar() {
    for (const mapa of datos.values()) mapa.clear();
    secuencia = 0;
  }
};

export default repositorioMemoria;

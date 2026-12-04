/* Aula Prece en SQL Server: una tabla por entidad (ver esquema.mjs), creadas solas
   la primera vez, con claves foraneas a su tabla padre. Las bajas son logicas
   (activo = 0). Las consultas se arman solo con columnas de la lista blanca. */

import { consultar } from "../../database/sqlserver/conexion.mjs";
import { ALTERACIONES, TABLAS, ORDEN, aColumna, aCampo } from "./esquema.mjs";

let preparado = null;

function sqlCrearTabla(nombre) {
  const { tabla, columnas } = TABLAS[nombre];
  const definiciones = Object.entries(columnas).map(([columna, tipo]) => `${columna} ${tipo}`);
  return `IF OBJECT_ID(N'dbo.${tabla}', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.${tabla} (
    id INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_${tabla} PRIMARY KEY,
    ${definiciones.join(",\n    ")},
    activo BIT NOT NULL CONSTRAINT df_${tabla}_activo DEFAULT 1,
    creado_en DATETIME2 NOT NULL CONSTRAINT df_${tabla}_creado DEFAULT SYSUTCDATETIME(),
    actualizado_en DATETIME2 NOT NULL CONSTRAINT df_${tabla}_actualizado DEFAULT SYSUTCDATETIME()
  );
END`;
}

async function preparar() {
  if (!preparado) {
    preparado = (async () => {
      for (const nombre of ORDEN) {
        const definicion = TABLAS[nombre];
        await consultar(sqlCrearTabla(nombre));
        if (definicion.padre) {
          const clave = `fk_${definicion.tabla}_${definicion.padre.columna}`;
          try {
            await consultar(`IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'${clave}')
              ALTER TABLE dbo.${definicion.tabla} ADD CONSTRAINT ${clave} FOREIGN KEY (${definicion.padre.columna}) REFERENCES dbo.${definicion.padre.tabla}(id);`);
          } catch (error) {
            console.warn(`[aula] no se pudo crear ${clave}: ${error.message}`);
          }
        }
        for (const indice of definicion.indices ?? []) {
          const nombreIndice = indice.match(/INDEX (\w+)/)[1];
          await consultar(`IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'${nombreIndice}') ${indice};`);
        }
      }
      for (const alteracion of ALTERACIONES) await consultar(alteracion);
    })().catch((error) => {
      preparado = null;
      throw error;
    });
  }
  return preparado;
}

function definicionDe(entidad) {
  const definicion = TABLAS[entidad];
  if (!definicion) throw new Error(`Entidad desconocida: ${entidad}`);
  return definicion;
}

function columnaValida(definicion, campo) {
  const columna = aColumna(campo);
  if (columna === "id" || columna === "creado_en" || columna === "actualizado_en") return columna;
  if (!(columna in definicion.columnas)) throw new Error(`Columna no permitida: ${campo}`);
  return columna;
}

function aRegistro(fila) {
  const registro = {};
  for (const [columna, valor] of Object.entries(fila)) {
    registro[aCampo(columna)] = valor instanceof Date ? valor.toISOString() : valor;
  }
  if ("activo" in registro) registro.activo = Boolean(registro.activo);
  return registro;
}

const repositorioSqlServer = {
  motor: "sqlserver",
  preparar,

  async crear(entidad, campos) {
    await preparar();
    const definicion = definicionDe(entidad);
    const columnas = [];
    const parametros = {};
    Object.entries(campos).forEach(([campo, valor], indice) => {
      /* Un NULL se omite: las columnas opcionales quedan en NULL solas. Mandarlo como parametro hace que
         el driver lo tipee como texto y SQL Server no lo convierte a VARBINARY (el contenido de los adjuntos viejos). */
      if (valor === undefined || valor === null) return;
      columnas.push(columnaValida(definicion, campo));
      parametros[`p${indice}`] = typeof valor === "boolean" ? (valor ? 1 : 0) : valor;
    });
    const nombres = Object.keys(parametros);
    const [fila] = await consultar(`INSERT INTO dbo.${definicion.tabla} (${columnas.join(", ")}) OUTPUT inserted.* VALUES (${nombres.map((n) => `@${n}`).join(", ")})`, parametros);
    return aRegistro(fila);
  },

  /* `campos`: solo esas columnas (p. ej. para listar adjuntos sin traer el contenido). */
  async listar(entidad, filtros = {}, { orden = "id", campos = null } = {}) {
    await preparar();
    const definicion = definicionDe(entidad);
    const seleccion = campos ? [...new Set(["id", ...campos.map((campo) => columnaValida(definicion, campo))])].join(", ") : "*";
    const condiciones = ["activo = 1"];
    const parametros = {};
    let n = 0;
    for (const [campo, valor] of Object.entries(filtros)) {
      const columna = columnaValida(definicion, campo);
      if (Array.isArray(valor)) {
        if (valor.length === 0) return [];
        const marcas = valor.map((item) => {
          n += 1;
          parametros[`f${n}`] = item;
          return `@f${n}`;
        });
        condiciones.push(`${columna} IN (${marcas.join(", ")})`);
      } else {
        n += 1;
        parametros[`f${n}`] = typeof valor === "boolean" ? (valor ? 1 : 0) : valor;
        condiciones.push(`${columna} = @f${n}`);
      }
    }
    /* SQL Server rechaza una columna repetida en el ORDER BY (error 169): con orden por id va sola. */
    const columnaOrden = columnaValida(definicion, orden);
    const ordenSql = columnaOrden === "id" ? "id" : `${columnaOrden}, id`;
    const filas = await consultar(`SELECT ${seleccion} FROM dbo.${definicion.tabla} WHERE ${condiciones.join(" AND ")} ORDER BY ${ordenSql}`, parametros);
    return filas.map(aRegistro);
  },

  async buscar(entidad, id) {
    await preparar();
    const definicion = definicionDe(entidad);
    const [fila] = await consultar(`SELECT * FROM dbo.${definicion.tabla} WHERE id = @id AND activo = 1`, { id: Number(id) });
    return fila ? aRegistro(fila) : null;
  },

  async actualizar(entidad, id, cambios) {
    await preparar();
    const definicion = definicionDe(entidad);
    const asignaciones = [];
    const parametros = { id: Number(id) };
    Object.entries(cambios).forEach(([campo, valor], indice) => {
      if (valor === undefined) return;
      asignaciones.push(`${columnaValida(definicion, campo)} = @c${indice}`);
      parametros[`c${indice}`] = typeof valor === "boolean" ? (valor ? 1 : 0) : valor;
    });
    if (asignaciones.length > 0) {
      await consultar(`UPDATE dbo.${definicion.tabla} SET ${asignaciones.join(", ")}, actualizado_en = SYSUTCDATETIME() WHERE id = @id AND activo = 1`, parametros);
    }
    return this.buscar(entidad, id);
  },

  async borrar(entidad, id) {
    await preparar();
    const definicion = definicionDe(entidad);
    await consultar(`UPDATE dbo.${definicion.tabla} SET activo = 0, actualizado_en = SYSUTCDATETIME() WHERE id = @id`, { id: Number(id) });
  },

  async estado() {
    await preparar();
    const tablas = {};
    for (const nombre of ORDEN) {
      const { tabla } = TABLAS[nombre];
      const [fila] = await consultar(`SELECT COUNT(*) AS total FROM dbo.${tabla} WHERE activo = 1`);
      tablas[tabla] = Number(fila?.total ?? 0);
    }
    return { motor: "sqlserver", tablas };
  }
};

export default repositorioSqlServer;

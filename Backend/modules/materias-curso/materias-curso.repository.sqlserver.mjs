/* Materias por curso en SQL Server (tablas relacionales, nada en JSON):

     materias ──< materias_curso >── anios_divisiones (del ciclo lectivo activo)

   La tabla materias_curso se crea sola la primera vez (si no existe), con sus
   claves foraneas y un indice unico que impide repetir una materia activa en el
   mismo curso. Las bajas son logicas (activo = 0): no se pierde el historial. */

import { consultar, enTransaccion } from "../../database/sqlserver/conexion.mjs";

const CREAR_TABLA = `
IF OBJECT_ID(N'dbo.materias_curso', N'U') IS NULL
BEGIN
  CREATE TABLE dbo.materias_curso (
    id                INT IDENTITY(1,1) NOT NULL CONSTRAINT pk_materias_curso PRIMARY KEY,
    escuela_id        INT NOT NULL,
    anio_division_id  INT NOT NULL,
    materia_id        INT NOT NULL,
    tipo              NVARCHAR(10) NOT NULL CONSTRAINT ck_materias_curso_tipo CHECK (tipo IN (N'aula', N'taller')),
    area              NVARCHAR(60) NULL,
    orden             INT NOT NULL CONSTRAINT df_materias_curso_orden DEFAULT 0,
    horas_semanales   INT NULL,
    activo            BIT NOT NULL CONSTRAINT df_materias_curso_activo DEFAULT 1,
    creado_por        INT NULL,
    actualizado_por   INT NULL,
    creado_en         DATETIME2 NOT NULL CONSTRAINT df_materias_curso_creado DEFAULT SYSUTCDATETIME(),
    actualizado_en    DATETIME2 NOT NULL CONSTRAINT df_materias_curso_actualizado DEFAULT SYSUTCDATETIME()
  );
END`;

const INDICE_UNICO = `
IF NOT EXISTS (SELECT 1 FROM sys.indexes WHERE name = N'ux_materias_curso_activa' AND object_id = OBJECT_ID(N'dbo.materias_curso'))
  CREATE UNIQUE INDEX ux_materias_curso_activa ON dbo.materias_curso (anio_division_id, materia_id) WHERE activo = 1;`;

const CLAVES_FORANEAS = [
  `IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'fk_materias_curso_division')
     ALTER TABLE dbo.materias_curso ADD CONSTRAINT fk_materias_curso_division FOREIGN KEY (anio_division_id) REFERENCES dbo.anios_divisiones(id);`,
  `IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'fk_materias_curso_materia')
     ALTER TABLE dbo.materias_curso ADD CONSTRAINT fk_materias_curso_materia FOREIGN KEY (materia_id) REFERENCES dbo.materias(id);`,
  `IF NOT EXISTS (SELECT 1 FROM sys.foreign_keys WHERE name = N'fk_materias_curso_escuela')
     ALTER TABLE dbo.materias_curso ADD CONSTRAINT fk_materias_curso_escuela FOREIGN KEY (escuela_id) REFERENCES dbo.escuelas(id);`
];

const SELECT_BASE = `
SELECT mc.id, ad.anio_curso, ad.division, mc.materia_id, m.nombre AS materia, mc.tipo, mc.area, mc.orden,
       mc.horas_semanales, mc.activo, mc.creado_en, mc.actualizado_en
  FROM dbo.materias_curso mc
  JOIN dbo.anios_divisiones ad ON ad.id = mc.anio_division_id
  JOIN dbo.materias m ON m.id = mc.materia_id`;

function fila(registro) {
  return {
    id: String(registro.id),
    anio: Number(registro.anio_curso),
    division: String(registro.division),
    materiaId: String(registro.materia_id),
    materia: registro.materia,
    tipo: registro.tipo,
    area: registro.area ?? null,
    orden: Number(registro.orden ?? 0),
    horasSemanales: registro.horas_semanales ?? null,
    activo: Boolean(registro.activo),
    creadoEn: registro.creado_en instanceof Date ? registro.creado_en.toISOString() : registro.creado_en,
    actualizadoEn: registro.actualizado_en instanceof Date ? registro.actualizado_en.toISOString() : registro.actualizado_en
  };
}

function actorNumerico(actorId) {
  const numero = Number(String(actorId ?? "").replace(/^usr_/, ""));
  return Number.isInteger(numero) && numero > 0 ? numero : null;
}

function errorConCodigo(code, message) {
  const error = new Error(message);
  error.code = code;
  return error;
}

let preparado = null;
let contextoCache = null;

async function preparar() {
  if (!preparado) {
    preparado = (async () => {
      await consultar(CREAR_TABLA);
      await consultar(INDICE_UNICO);
      for (const sentencia of CLAVES_FORANEAS) {
        try {
          await consultar(sentencia);
        } catch (error) {
          console.warn(`[materias-curso] no se pudo crear una clave foranea: ${error.message}`);
        }
      }
    })().catch((error) => {
      preparado = null;
      throw error;
    });
  }
  return preparado;
}

async function contexto() {
  if (contextoCache) return contextoCache;
  const [escuela] = await consultar("SELECT TOP 1 id FROM escuelas ORDER BY id");
  if (!escuela) throw new Error("La tabla escuelas esta vacia.");
  const [ciclo] = await consultar("SELECT TOP 1 id, anio FROM ciclos_lectivos WHERE escuela_id = @escuela AND activo = 1 ORDER BY anio DESC", { escuela: escuela.id });
  if (!ciclo) throw new Error("No hay un ciclo lectivo activo en ciclos_lectivos.");
  contextoCache = { escuelaId: escuela.id, cicloId: ciclo.id };
  return contextoCache;
}

async function idDelCurso(q, anio, division) {
  const { cicloId } = await contexto();
  const [curso] = await q("SELECT id FROM anios_divisiones WHERE ciclo_lectivo_id = @ciclo AND anio_curso = @anio AND division = @division",
    { ciclo: cicloId, anio: Number(anio), division: String(division) });
  if (!curso) throw errorConCodigo("CURSO_INEXISTENTE", `El curso ${anio}° ${division} no existe en anios_divisiones para el ciclo activo.`);
  return curso.id;
}

async function idDeMateria(q, nombre) {
  const { escuelaId } = await contexto();
  const [existente] = await q("SELECT id FROM materias WHERE escuela_id = @escuela AND nombre = @nombre", { escuela: escuelaId, nombre });
  if (existente) return existente.id;
  const [nueva] = await q("INSERT INTO materias (escuela_id, nombre) OUTPUT inserted.id AS id VALUES (@escuela, @nombre)", { escuela: escuelaId, nombre });
  return nueva.id;
}

const repositorioSqlServer = {
  motor: "sqlserver",
  preparar,

  async listar({ anio = null, division = null } = {}) {
    await preparar();
    const { cicloId } = await contexto();
    const filtros = ["mc.activo = 1", "ad.ciclo_lectivo_id = @ciclo"];
    const parametros = { ciclo: cicloId };
    if (anio !== null) { filtros.push("ad.anio_curso = @anio"); parametros.anio = Number(anio); }
    if (division !== null) { filtros.push("ad.division = @division"); parametros.division = String(division); }
    const filas = await consultar(`${SELECT_BASE} WHERE ${filtros.join(" AND ")} ORDER BY ad.anio_curso, ad.division, mc.orden, m.nombre`, parametros);
    return filas.map(fila);
  },

  async buscar(id) {
    await preparar();
    const [registro] = await consultar(`${SELECT_BASE} WHERE mc.id = @id`, { id: Number(id) });
    return registro ? fila(registro) : null;
  },

  async crear({ anio, division, materia, tipo, area = null, orden = 0, horasSemanales = null, actorId = null }) {
    await preparar();
    const { escuelaId } = await contexto();
    const id = await enTransaccion(async (q) => {
      const cursoId = await idDelCurso(q, anio, division);
      const materiaId = await idDeMateria(q, materia);
      const [repetida] = await q("SELECT id FROM dbo.materias_curso WHERE anio_division_id = @curso AND materia_id = @materia AND activo = 1",
        { curso: cursoId, materia: materiaId });
      if (repetida) throw errorConCodigo("DUPLICADO", `${materia} ya está cargada en ${anio}° ${division}.`);
      const [nueva] = await q(`INSERT INTO dbo.materias_curso (escuela_id, anio_division_id, materia_id, tipo, area, orden, horas_semanales, creado_por, actualizado_por)
        OUTPUT inserted.id AS id VALUES (@escuela, @curso, @materia, @tipo, @area, @orden, @horas, @actor, @actor)`,
        { escuela: escuelaId, curso: cursoId, materia: materiaId, tipo, area, orden: Number(orden) || 0, horas: horasSemanales, actor: actorNumerico(actorId) });
      return nueva.id;
    });
    return this.buscar(id);
  },

  async actualizar(id, cambios, actorId = null) {
    await preparar();
    const asignaciones = [];
    const parametros = { id: Number(id), actor: actorNumerico(actorId) };
    if (cambios.tipo !== undefined) { asignaciones.push("tipo = @tipo"); parametros.tipo = cambios.tipo; }
    if (cambios.area !== undefined) { asignaciones.push("area = @area"); parametros.area = cambios.area; }
    if (cambios.orden !== undefined) { asignaciones.push("orden = @orden"); parametros.orden = Number(cambios.orden) || 0; }
    if (cambios.horasSemanales !== undefined) { asignaciones.push("horas_semanales = @horas"); parametros.horas = cambios.horasSemanales; }
    if (cambios.materia !== undefined) {
      const materiaId = await idDeMateria(consultar, cambios.materia);
      asignaciones.push("materia_id = @materia");
      parametros.materia = materiaId;
    }
    if (asignaciones.length > 0) {
      await consultar(`UPDATE dbo.materias_curso SET ${asignaciones.join(", ")}, actualizado_por = @actor, actualizado_en = SYSUTCDATETIME()
        WHERE id = @id AND activo = 1`, parametros);
    }
    return this.buscar(id);
  },

  async desactivar(id, actorId = null) {
    await preparar();
    await consultar("UPDATE dbo.materias_curso SET activo = 0, actualizado_por = @actor, actualizado_en = SYSUTCDATETIME() WHERE id = @id",
      { id: Number(id), actor: actorNumerico(actorId) });
    return this.buscar(id);
  },

  async estado() {
    await preparar();
    const { cicloId } = await contexto();
    const [totales] = await consultar(`SELECT COUNT(*) AS total, COUNT(DISTINCT mc.anio_division_id) AS cursos
      FROM dbo.materias_curso mc JOIN dbo.anios_divisiones ad ON ad.id = mc.anio_division_id
      WHERE mc.activo = 1 AND ad.ciclo_lectivo_id = @ciclo`, { ciclo: cicloId });
    return { motor: "sqlserver", tabla: "dbo.materias_curso", total: Number(totales?.total ?? 0), cursos: Number(totales?.cursos ?? 0) };
  }
};

export default repositorioSqlServer;

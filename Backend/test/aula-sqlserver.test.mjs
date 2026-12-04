/* Aula Prece en SQL Server: el SQL que arma el repositorio es valido para SQL Server.
   Se reemplaza la conexion por una que guarda cada consulta. */
import assert from "node:assert/strict";
import test, { mock } from "node:test";

const consultas = [];
mock.module("../database/sqlserver/conexion.mjs", {
  namedExports: {
    consultar: async (texto, parametros = {}) => {
      consultas.push({ texto, parametros });
      if (/^INSERT/.test(texto.trim())) return [{ id: 1, docente_email: "pgareis@abc.gob.ar", activo: true, creado_en: new Date("2026-12-03T12:00:00Z") }];
      return [];
    }
  }
});

const { default: repositorio } = await import("../modules/aula/aula.repository.sqlserver.mjs");

const ultimaSelect = () => consultas.filter((c) => /^SELECT \* FROM/.test(c.texto)).at(-1).texto;

test("el ORDER BY nunca repite una columna (SQL Server da error 169)", async () => {
  await repositorio.listar("aulas", { docenteEmail: "pgareis@abc.gob.ar" });
  assert.match(ultimaSelect(), /ORDER BY id$/);
  assert.doesNotMatch(ultimaSelect(), /ORDER BY id, id/);

  await repositorio.listar("preguntas", { evaluacionId: [1, 2] }, { orden: "orden" });
  assert.match(ultimaSelect(), /evaluacion_id IN \(@f\d+, @f\d+\) ORDER BY orden, id$/);
});

test("crea las tablas una sola vez, con sus claves foráneas, e inserta con parámetros", async () => {
  const creadas = consultas.filter((c) => /CREATE TABLE dbo\.aula_/.test(c.texto)).length;
  assert.equal(creadas, 10);
  assert.ok(consultas.some((c) => /ALTER COLUMN texto NVARCHAR\(MAX\)/.test(c.texto)), "el texto del muro pasa a NVARCHAR(MAX)");
  assert.ok(consultas.some((c) => /ADD drive_id NVARCHAR\(100\) NULL/.test(c.texto)), "los adjuntos suman el id de Drive");
  assert.ok(consultas.some((c) => /CREATE TABLE dbo\.aula_drive_cuentas/.test(c.texto)), "tabla de cuentas de Drive");
  assert.ok(consultas.some((c) => /FOREIGN KEY \(aula_id\) REFERENCES dbo\.aula_aulas\(id\)/.test(c.texto)));

  const registro = await repositorio.crear("aulas", { docenteEmail: "pgareis@abc.gob.ar", anio: 4, dePrueba: true, grupoTaller: undefined });
  const insert = consultas.at(-1);
  assert.match(insert.texto, /^INSERT INTO dbo\.aula_aulas \(docente_email, anio, de_prueba\) OUTPUT inserted\.\* VALUES \(@p0, @p1, @p2\)$/);
  assert.deepEqual(insert.parametros, { p0: "pgareis@abc.gob.ar", p1: 4, p2: 1 });
  assert.equal(registro.docenteEmail, "pgareis@abc.gob.ar");
  assert.equal(registro.creadoEn, "2026-12-03T12:00:00.000Z");
  assert.equal(consultas.filter((c) => /CREATE TABLE/.test(c.texto)).length, 10, "no vuelve a crear tablas");
});

test("un adjunto en Drive se guarda sin contenido: el NULL no viaja como parametro", async () => {
  await repositorio.crear("archivos", { aulaId: 3, nombre: "Guía.pdf", tipo: "application/pdf", tamano: 23, contenido: null, driveId: "d1", enlaceDrive: "https://drive.google.com/file/d/d1/view", autorEmail: "pgareis@abc.gob.ar" });
  const insert = consultas.at(-1);
  assert.doesNotMatch(insert.texto, /contenido/, "sin la columna binaria, SQL Server la deja en NULL");
  assert.ok(Object.values(insert.parametros).every((valor) => valor !== null));
  assert.match(insert.texto, /drive_id/);
});

test("los adjuntos se listan sin traer el contenido", async () => {
  await repositorio.listar("archivos", { aulaId: 3 }, { campos: ["nombre", "tipo", "tamano", "publicacionId"] });
  assert.match(consultas.at(-1).texto, /^SELECT id, nombre, tipo, tamano, publicacion_id FROM dbo\.aula_archivos WHERE activo = 1 AND aula_id = @f\d+ ORDER BY id$/);
});

test("una columna fuera de la lista blanca se rechaza", async () => {
  await assert.rejects(() => repositorio.listar("aulas", { "1=1; DROP TABLE x --": 1 }), /Columna no permitida/);
});

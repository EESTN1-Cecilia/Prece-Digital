/* El pase de año y los egresados quedan en la base: se guardan en las tablas
   ps_* y vuelven al reiniciar el servidor. */

import test from "node:test";
import assert from "node:assert/strict";
import { crearPersistencia, tablaDe } from "../database/persistencia.mjs";
import { getStore } from "../database/memory-store.mjs";
import studentRepository from "../modules/students/students.repository.mjs";
import courseChangesService from "../modules/course-changes/course-changes.service.mjs";

function adaptadorFalso() {
  const colecciones = new Map();
  const tablas = new Map();
  const blobs = new Map();
  const log = [];
  return {
    tablas, blobs, log,
    leerColecciones: async () => [...colecciones.values()],
    leerTabla: async (tabla) => [...tablas.get(tabla).filas.values()].sort((a, b) => a.orden - b.orden),
    leerBlobs: async () => [...blobs.entries()].flatMap(([clave, partes]) => partes.map((valor, parte) => ({ clave, parte, valor }))),
    asegurarTabla: async ({ coleccion, tabla, tipo, columnas }) => {
      colecciones.set(coleccion, { coleccion, tabla, tipo });
      if (!tablas.has(tabla)) tablas.set(tabla, { columnas: new Set(), filas: new Map() });
      columnas.forEach((c) => tablas.get(tabla).columnas.add(c));
      blobs.delete(coleccion);
    },
    escribirFilas: async (tabla, _columnas, filas, borrar) => {
      log.push({ tabla, filas: filas.map((f) => f.clave), borrar });
      const t = tablas.get(tabla);
      borrar.forEach((k) => t.filas.delete(k));
      filas.forEach((f) => t.filas.set(f.clave, { ...f }));
    },
    escribirBlob: async (clave, partes) => blobs.set(clave, partes),
    cerrar: async () => {}
  };
}

test("pase de año y egresados se guardan en la base y vuelven al reiniciar", async () => {
  const usuario = { id: "usr-sec", displayName: "Secretaría", assignments: [{ schoolId: "esc-1" }] };
  for (const alumno of studentRepository.all().filter((a) => ["5|4", "7|1"].includes(`${a.curso}|${a.division}`))) studentRepository.deactivate(alumno.id);
  studentRepository.create({ id: "per-1", escuelaId: "esc-1", apellido: "Guardado", nombre: "Uno", dni: "61000001", curso: 5, division: "4", grupoTaller: "5.2", condicion: "regular" });
  studentRepository.create({ id: "per-2", escuelaId: "esc-1", apellido: "Guardado", nombre: "Dos", dni: "61000002", curso: 7, division: "1", orientacion: "Técnico en Informática", condicion: "regular", fechaNacimiento: "2008-05-04" });

  courseChangesService.pasarDeAnio({ anio: 2026, curso: 5, division: "4", divisionDestino: "4" }, usuario);
  courseChangesService.pasarDeAnio({ anio: 2026, curso: 7, division: "1" }, usuario);

  const base = adaptadorFalso();
  await crearPersistencia(base, getStore()).guardar();
  assert.ok(base.tablas.has(tablaDe("egresados")), "se crea la tabla ps_egresados");
  assert.equal(tablaDe("egresados"), "ps_egresados");

  /* "Reinicio": un store vacío que se carga solo desde la base. */
  const nuevo = {};
  await crearPersistencia(base, nuevo).cargar();
  const egresado = [...nuevo.egresados.values()].find((e) => e.alumnoId === "per-2");
  assert.equal(egresado.anioEgreso, 2026);
  assert.equal(egresado.tecnicatura, "Técnico en Informática");
  assert.equal(egresado.legajo.fechaNacimiento, "2008-05-04");
  assert.equal(nuevo.students.get("per-2").isActive, false);
  assert.equal(nuevo.students.get("per-2").egresado, true);
  assert.equal(nuevo.students.get("per-1").curso, 6);
  assert.equal(nuevo.students.get("per-1").grupoTaller, null);
  const movimiento = [...nuevo.courseChangesMovimientos.values()].find((m) => m.alumnoId === "per-1");
  assert.equal(movimiento.paseDeAnio, true);
});

/* Los cursos asignados a un preceptor se guardan en asignaciones_preceptores y
   vuelven a cargarse al reiniciar el servidor (antes se perdian en cada deploy).
   Se usa una base SQL simulada que responde a las consultas del modulo. */
import assert from "node:assert/strict";
import test, { mock } from "node:test";

const tablas = {
  usuarios: [], usuario_roles: [], asignaciones_preceptores: [],
  anios_divisiones: [{ id: 11, anio_curso: 1, division: "1" }, { id: 12, anio_curso: 2, division: "2" }]
};
const ejecutadas = [];

async function consultar(texto, p = {}) {
  ejecutadas.push(texto);
  const t = texto.replace(/\s+/g, " ").trim();
  if (t.startsWith("SELECT TOP 1 id FROM escuelas")) return [{ id: 1 }];
  if (t.startsWith("SELECT TOP 1 id FROM ciclos_lectivos")) return [{ id: 7 }];
  if (t.startsWith("SELECT id, codigo FROM roles")) return [{ id: 3, codigo: "preceptor" }, { id: 1, codigo: "admin" }];
  if (t.startsWith("SELECT OBJECT_ID")) return [{ id: 99 }];
  if (t.startsWith("SELECT id, email, dni FROM usuarios")) return tablas.usuarios.map(({ id, email, dni }) => ({ id, email, dni }));
  if (t.startsWith("SELECT id, anio_curso, division FROM anios_divisiones")) return tablas.anios_divisiones;
  if (t.startsWith("SELECT id, nombre FROM materias") || t.startsWith("SELECT id, nombre FROM grupos_taller")) return [];
  if (t.startsWith("INSERT INTO usuarios")) {
    const fila = { id: 50 + tablas.usuarios.length, email: p.email, dni: p.dni ?? "PEND", nombre: p.nombre, apellido: p.apellido, password_hash: p.hash, activo: true, creado_en: new Date(), actualizado_en: new Date() };
    tablas.usuarios.push(fila);
    return [{ id: fila.id }];
  }
  if (t.startsWith("SELECT rol_id, activo FROM usuario_roles")) return tablas.usuario_roles.filter((r) => r.usuario_id === p.id);
  if (t.startsWith("INSERT INTO usuario_roles")) { tablas.usuario_roles.push({ usuario_id: p.id, rol_id: p.rol, activo: true }); return []; }
  if (t.startsWith("SELECT dni FROM usuarios WHERE id")) return [{ dni: "PEND" }];
  if (t.startsWith("SELECT id FROM docentes")) return [];
  if (t.startsWith("SELECT id, materia_id, anio_division_id FROM asignaciones_docentes")) return [];
  if (t.startsWith("SELECT id, anio_division_id, activo FROM asignaciones_preceptores")) return tablas.asignaciones_preceptores.filter((a) => a.usuario_id === p.id);
  if (t.startsWith("INSERT INTO asignaciones_preceptores")) { tablas.asignaciones_preceptores.push({ id: tablas.asignaciones_preceptores.length + 1, usuario_id: p.usuario, anio_division_id: p.curso, activo: true }); return []; }
  if (t.startsWith("UPDATE asignaciones_preceptores SET activo = 0 WHERE id")) { tablas.asignaciones_preceptores.find((a) => a.id === p.id).activo = false; return []; }
  if (t.startsWith("UPDATE asignaciones_preceptores SET activo = 1 WHERE id")) { tablas.asignaciones_preceptores.find((a) => a.id === p.id).activo = true; return []; }
  /* Carga inicial. */
  if (t.startsWith("SELECT id, nombre, apellido, dni, email")) return tablas.usuarios.map((u) => ({ ...u, telefono: null, ultimo_acceso: null, debe_cambiar_password: false, password_actualizada_en: null }));
  if (t.startsWith("SELECT ur.usuario_id, r.codigo")) return tablas.usuario_roles.filter((r) => r.activo).map((r) => ({ usuario_id: r.usuario_id, codigo: r.rol_id === 3 ? "preceptor" : "admin" }));
  if (t.startsWith("SELECT ap.usuario_id")) {
    return tablas.asignaciones_preceptores.filter((a) => a.activo).map((a) => {
      const curso = tablas.anios_divisiones.find((c) => c.id === a.anio_division_id);
      return { usuario_id: a.usuario_id, anio_curso: curso.anio_curso, division: curso.division, creado_en: new Date("2026-12-01") };
    });
  }
  if (t.startsWith("SELECT a.id, a.docente_id") || t.startsWith("SELECT asignacion_docente_id")) return [];
  return [];
}

mock.module("../database/sqlserver/conexion.mjs", {
  namedExports: { consultar, enTransaccion: async (trabajo) => trabajo(consultar), obtenerPool: async () => null, cerrarPool: async () => {} }
});

const { crearPersonalRelacional } = await import("../database/personal-sqlserver.mjs");
const { getStore, resetStore } = await import("../database/memory-store.mjs");
const { userRepository } = await import("../database/repositories/user.repository.mjs");

test("los cursos del preceptor se escriben en asignaciones_preceptores y se recargan", async () => {
  resetStore();
  const personal = crearPersonalRelacional();
  userRepository.create({ id: "usr_tmp", email: "ale@precedigital.com", passwordHash: "x", displayName: "Alejandra Caria", nombre: "Alejandra", apellido: "Caria",
    assignments: [{ role: "preceptor", cursos: [{ curso: 1, division: "1" }, { curso: 2, division: "2" }] }], isActive: true });
  await personal.sincronizar(getStore(), { forzar: true });
  assert.deepEqual(tablas.asignaciones_preceptores.filter((a) => a.activo).map((a) => a.anio_division_id).sort(), [11, 12]);

  /* Direccion le quita 2° 2°: queda inactiva, no se borra. */
  const usuario = [...getStore().users.values()].find((u) => u.email === "ale@precedigital.com");
  userRepository.update(usuario.id, { assignments: [{ role: "preceptor", cursos: [{ curso: 1, division: "1" }] }] });
  await personal.sincronizar(getStore());
  assert.deepEqual(tablas.asignaciones_preceptores.map((a) => [a.anio_division_id, a.activo]), [[11, true], [12, false]]);

  /* Reinicio del servidor: el store se vacia y se recarga desde la base. */
  resetStore();
  await crearPersonalRelacional().cargar(getStore());
  const recargada = [...getStore().users.values()].find((u) => u.email === "ale@precedigital.com");
  assert.deepEqual(recargada.assignments, [{ role: "preceptor", cursos: [{ curso: 1, division: "1", actualizadoEn: "2026-12-01" }] }]);
});

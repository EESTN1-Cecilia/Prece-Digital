/* Pase de año por curso (uno, varios o todos los alumnos) y registro de egresados
   para los alumnos de 7.°: Secretaría conserva una copia del legajo. */

import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { createApp } from "../src/app.mjs";
import { apiRoutes } from "../routes/index.mjs";
import { seedAuthData } from "../database/seeds/auth.seed.mjs";
import { seedCourseChanges } from "../database/seeds/course-changes.seed.mjs";
import studentRepository from "../modules/students/students.repository.mjs";
import { getStore } from "../database/memory-store.mjs";

const PUERTO = 4031;
const base = `http://127.0.0.1:${PUERTO}`;
let servidor;
let secretaria;
let docente;

async function login(email, password) {
  const respuesta = await fetch(`${base}/api/v1/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  return (await respuesta.json()).accessToken;
}

async function pedir(metodo, ruta, token, cuerpo) {
  const cabeceras = token ? { authorization: `Bearer ${token}` } : {};
  if (cuerpo !== undefined) cabeceras["content-type"] = "application/json";
  const respuesta = await fetch(`${base}${ruta}`, { method: metodo, headers: cabeceras, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  return { status: respuesta.status, cuerpo: await respuesta.json() };
}

function alumno(id, curso, division, extra = {}) {
  studentRepository.create({ id, escuelaId: "esc-1", apellido: `Pase${id}`, nombre: "Prueba", dni: `5${String(Math.floor(Math.random() * 1e7)).padStart(7, "0")}`, curso, division, condicion: "regular", ...extra });
}

before(async () => {
  await seedAuthData();
  seedCourseChanges();
  for (const alumnoActivo of studentRepository.all().filter((a) => (a.curso === 2 && a.division === "6") || (a.curso === 7 && a.division === "3"))) {
    studentRepository.deactivate(alumnoActivo.id);
  }
  alumno("pa-1", 2, "6", { grupoTaller: "2.5" });
  alumno("pa-2", 2, "6");
  alumno("pa-3", 2, "6");
  alumno("pa-4", 3, "6");
  alumno("pa-5", 7, "3", { orientacion: "Técnico en Programación", email: "egresa@correo.com" });
  alumno("pa-6", 7, "3", { orientacion: "Técnico en Programación" });
  alumno("pt-1", 3, "1");
  alumno("pt-2", 3, "1");
  alumno("pt-3", 3, "1");
  servidor = createApp(apiRoutes);
  await new Promise((listo) => servidor.listen(PUERTO, listo));
  secretaria = await login("secretaria@prece.local", "Secretaria123!");
  docente = await login("docente@prece.local", "Docente123!");
});

after(async () => {
  await new Promise((listo) => servidor.close(listo));
});

test("un docente no puede pasar de año ni ver egresados (403)", async () => {
  assert.equal((await pedir("POST", "/api/v1/movimientos-cursos/pase-de-anio", docente, { anio: 2026, curso: 2, division: "6", divisionDestino: "2" })).status, 403);
  assert.equal((await pedir("GET", "/api/v1/egresados", docente)).status, 403);
});

test("pasa solo a los alumnos elegidos a la división de destino y les borra el grupo de taller", async () => {
  const r = await pedir("POST", "/api/v1/movimientos-cursos/pase-de-anio", secretaria, { anio: 2026, curso: 2, division: "6", divisionDestino: "2", alumnoIds: ["pa-1"] });
  assert.equal(r.status, 201);
  assert.equal(r.cuerpo.data.exitosos, 1);
  assert.deepEqual(r.cuerpo.data.destino.curso, 3);
  const movido = studentRepository.findById("pa-1");
  assert.equal(movido.curso, 3);
  assert.equal(movido.division, "2");
  assert.equal(movido.grupoTaller, null);
  assert.equal(studentRepository.findById("pa-2").curso, 2);
});

test("sin elegir alumnos pasa a todo el curso y no deja pasar dos veces en el mismo ciclo", async () => {
  const r = await pedir("POST", "/api/v1/movimientos-cursos/pase-de-anio", secretaria, { anio: 2026, curso: 2, division: "6", divisionDestino: "1" });
  assert.equal(r.status, 201);
  assert.equal(r.cuerpo.data.exitosos, 2);
  assert.equal(studentRepository.findById("pa-3").curso, 3);

  const otraVez = await pedir("POST", "/api/v1/movimientos-cursos/pase-de-anio", secretaria, { anio: 2026, curso: 3, division: "2", divisionDestino: "1", alumnoIds: ["pa-1"] });
  assert.equal(otraVez.cuerpo.data.exitosos, 0);
  assert.match(otraVez.cuerpo.data.movimientos[0].error.message, /Ya pasó de año/);
  assert.equal(studentRepository.findById("pa-1").curso, 3);
});

test("de 3.° a 4.° la división elegida define la tecnicatura", async () => {
  const r = await pedir("POST", "/api/v1/movimientos-cursos/pase-de-anio", secretaria, { anio: 2026, curso: 3, division: "6", divisionDestino: "3" });
  assert.equal(r.status, 201);
  assert.equal(r.cuerpo.data.destino.tecnicatura, "Técnico en Programación");
  assert.equal(studentRepository.findById("pa-4").orientacion, "Técnico en Programación");
});

test("rechaza una división de destino que no existe (422)", async () => {
  const r = await pedir("POST", "/api/v1/movimientos-cursos/pase-de-anio", secretaria, { anio: 2026, curso: 3, division: "1", divisionDestino: "9" });
  assert.equal(r.status, 422);
});

test("los alumnos de 7.° pasan a Egresados con su legajo y quedan dados de baja", async () => {
  getStore().gradesCalificaciones ??= new Map();
  getStore().gradesCalificaciones.set("cal-egr-1", { id: "cal-egr-1", alumnoId: "pa-5", materia: "Matemática", nota: 9 });
  const r = await pedir("POST", "/api/v1/movimientos-cursos/pase-de-anio", secretaria, { anio: 2026, curso: 7, division: "3", alumnoIds: ["pa-5"] });
  assert.equal(r.status, 201);
  assert.equal(r.cuerpo.data.tipo, "egreso");
  const alumnoEgresado = studentRepository.findById("pa-5");
  assert.equal(alumnoEgresado.isActive, false);
  assert.equal(alumnoEgresado.egresado, true);
  assert.equal(studentRepository.findById("pa-6").isActive, true);

  const lista = await pedir("GET", "/api/v1/egresados?anio=2026", secretaria);
  assert.equal(lista.status, 200);
  const fila = lista.cuerpo.data.find((e) => e.alumnoId === "pa-5");
  assert.equal(fila.tecnicatura, "Técnico en Programación");
  assert.equal(fila.email, "egresa@correo.com");

  const detalle = await pedir("GET", `/api/v1/egresados/${fila.id}`, secretaria);
  assert.equal(detalle.cuerpo.data.legajo.id, "pa-5");
  assert.equal(detalle.cuerpo.data.resumenDatos.gradesCalificaciones, 1);
  assert.equal(detalle.cuerpo.data.datosAsociados.gradesCalificaciones[0].nota, 9);

  const otraVez = await pedir("POST", "/api/v1/movimientos-cursos/pase-de-anio", secretaria, { anio: 2026, curso: 7, division: "3", alumnoIds: ["pa-5"] });
  assert.equal(otraVez.cuerpo.data.exitosos, 0);
});

test("de 3.° a 4.° cada alumno puede ir a su tecnicatura y uno a otro curso", async () => {
  const r = await pedir("POST", "/api/v1/movimientos-cursos/pase-de-anio", secretaria, {
    anio: 2026, curso: 3, division: "1", alumnoIds: ["pt-1", "pt-2", "pt-3"],
    destinos: { "pt-1": { curso: 4, division: "1" }, "pt-2": { curso: 4, division: "3" }, "pt-3": { curso: 3, division: "2" } }
  });
  assert.equal(r.status, 201);
  assert.equal(r.cuerpo.data.exitosos, 3);
  assert.equal(r.cuerpo.data.destino, null);
  assert.equal(studentRepository.findById("pt-1").orientacion, "Técnico en Informática");
  assert.equal(studentRepository.findById("pt-2").orientacion, "Técnico en Programación");
  const otro = studentRepository.findById("pt-3");
  assert.equal(otro.curso, 3);
  assert.equal(otro.division, "2");
  assert.equal(r.cuerpo.data.movimientos.find((m) => m.alumnoId === "pt-3").cursoNuevo, 3);
});

test("un destino inexistente se informa sin frenar a los demás", async () => {
  alumno("pt-4", 5, "1");
  alumno("pt-5", 5, "1");
  const r = await pedir("POST", "/api/v1/movimientos-cursos/pase-de-anio", secretaria, {
    anio: 2026, curso: 5, division: "1", divisionDestino: "1", alumnoIds: ["pt-4", "pt-5"], destinos: { "pt-5": { curso: 6, division: "9" } }
  });
  assert.equal(r.cuerpo.data.exitosos, 1);
  assert.equal(r.cuerpo.data.fallidos, 1);
  assert.equal(studentRepository.findById("pt-4").curso, 6);
});

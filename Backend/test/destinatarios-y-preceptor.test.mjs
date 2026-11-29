/* Informes de Direccion para el personal (docentes y preceptores) o toda la
   comunidad, y el nombre del preceptor de un curso para el encabezado de las planillas. */

import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { createApp } from "../src/app.mjs";
import { apiRoutes } from "../routes/index.mjs";
import { seedAuthData } from "../database/seeds/auth.seed.mjs";
import { userRepository } from "../database/repositories/user.repository.mjs";
import { cursosDelPreceptor, claveCurso } from "../modules/preceptor-assignments/alcance.mjs";

const PUERTO = 4077;
const base = `http://127.0.0.1:${PUERTO}`;
let servidor;
let director;
let preceptor;
let docente;

async function login(email, password) {
  const r = await fetch(`${base}/api/v1/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  assert.equal(r.status, 200, email);
  return (await r.json()).accessToken;
}

async function pedir(metodo, ruta, token, cuerpo) {
  const cabeceras = token ? { authorization: `Bearer ${token}` } : {};
  if (cuerpo !== undefined) cabeceras["content-type"] = "application/json";
  const r = await fetch(`${base}${ruta}`, { method: metodo, headers: cabeceras, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  return { status: r.status, cuerpo: await r.json() };
}

before(async () => {
  await seedAuthData();
  servidor = createApp(apiRoutes);
  await new Promise((listo) => servidor.listen(PUERTO, listo));
  director = await login("director@prece.local", "Director123!");
  preceptor = await login("preceptor@prece.local", "Preceptor123!");
  docente = await login("docente@prece.local", "Docente123!");
});

after(async () => {
  await new Promise((listo) => servidor.close(listo));
});

const ids = (respuesta) => (respuesta.cuerpo.data ?? []).map((i) => i.titulo);

test("un informe para el personal le llega a docentes y preceptores, no a alumnos", async () => {
  const creado = await pedir("POST", "/api/v1/informes-direccion", director, { titulo: "Reunión de personal", texto: "Jueves 18 h en el SUM.", destinatarios: "personal" });
  assert.equal(creado.status, 201, JSON.stringify(creado.cuerpo));
  assert.ok(ids(await pedir("GET", "/api/v1/informes-direccion", docente)).includes("Reunión de personal"));
  assert.ok(ids(await pedir("GET", "/api/v1/informes-direccion?destinatario=preceptores", preceptor)).includes("Reunión de personal"));
  assert.ok(!ids(await pedir("GET", "/api/v1/informes-direccion?destinatario=alumnos", director)).includes("Reunión de personal"));
});

test("un informe para toda la comunidad le llega tambien al docente", async () => {
  await pedir("POST", "/api/v1/informes-direccion", director, { titulo: "Acto del 25", texto: "Asistencia obligatoria.", destinatarios: "todos" });
  assert.ok(ids(await pedir("GET", "/api/v1/informes-direccion", docente)).includes("Acto del 25"));
  assert.ok(ids(await pedir("GET", "/api/v1/informes-direccion?destinatario=alumnos", director)).includes("Acto del 25"));
});

test("las planillas muestran el preceptor del curso (solo para el personal)", async () => {
  const usuario = userRepository.findByEmail("preceptor@prece.local");
  const [curso] = cursosDelPreceptor(usuario);
  assert.ok(curso, "el preceptor de prueba tiene cursos");
  const clave = claveCurso(curso.curso, curso.division);
  const { status, cuerpo } = await pedir("GET", `/api/v1/preceptores/del-curso?curso=${clave}`, docente);
  assert.equal(status, 200);
  assert.equal(cuerpo.data.apellido, usuario.apellido ?? "");
  assert.equal(cuerpo.data.nombre, usuario.nombre ?? "");
  assert.ok(cuerpo.data.nombreCompleto, "trae un nombre para mostrar");
  assert.equal(Object.keys(cuerpo.data).includes("email"), false, "solo el nombre");

  assert.equal((await pedir("GET", "/api/v1/preceptores/del-curso?curso=9-9", docente)).cuerpo.data, null);
  assert.equal((await pedir("GET", `/api/v1/preceptores/del-curso?curso=${clave}`)).status, 401);
});

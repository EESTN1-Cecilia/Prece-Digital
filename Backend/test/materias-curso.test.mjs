/* Materias por curso: ABM, carga del plan sin duplicar y permisos. */
import assert from "node:assert/strict";
import test, { after, before } from "node:test";
import { createApp } from "../src/app.mjs";
import { apiRoutes } from "../routes/index.mjs";
import { seedAuthData } from "../database/seeds/auth.seed.mjs";
import repositorio from "../modules/materias-curso/repositorio.mjs";

const PUERTO = 4033;
const base = `http://127.0.0.1:${PUERTO}`;
let servidor;
let director;
let preceptor;

async function login(email, password) {
  const r = await fetch(`${base}/api/v1/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  return (await r.json()).accessToken;
}

async function pedir(metodo, ruta, token, cuerpo) {
  const cabeceras = { authorization: `Bearer ${token}` };
  if (cuerpo !== undefined) cabeceras["content-type"] = "application/json";
  const r = await fetch(`${base}${ruta}`, { method: metodo, headers: cabeceras, body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo) });
  return { status: r.status, cuerpo: await r.json() };
}

before(async () => {
  await seedAuthData();
  repositorio.vaciar?.();
  servidor = createApp(apiRoutes);
  await new Promise((listo) => servidor.listen(PUERTO, listo));
  director = await login("director@prece.local", "Director123!");
  preceptor = await login("preceptor@prece.local", "Preceptor123!");
});

after(async () => {
  await new Promise((listo) => servidor.close(listo));
});

test("carga el plan de un curso y no duplica si se vuelve a cargar", async () => {
  const r = await pedir("POST", "/api/v1/materias-curso/cargar-plan", director, { curso: 1, division: "1" });
  assert.equal(r.status, 201);
  assert.ok(r.cuerpo.data.creadas >= 10);
  const otra = await pedir("POST", "/api/v1/materias-curso/cargar-plan", director, { curso: 1, division: "1" });
  assert.equal(otra.cuerpo.data.creadas, 0);
  const lista = await pedir("GET", "/api/v1/materias-curso?curso=1&division=1", preceptor);
  assert.equal(lista.status, 200);
  const lenguajes = lista.cuerpo.data.find((item) => item.materia === "LENGUAJES TECNOLÓGICOS 1");
  assert.equal(lenguajes.tipo, "taller");
  assert.equal(lista.cuerpo.data.find((item) => item.materia === "EDUCACIÓN ARTÍSTICA").tipo, "aula");
  assert.ok(lista.cuerpo.almacenamiento.motor);
});

test("alta, modificación y baja de una materia del curso", async () => {
  const alta = await pedir("POST", "/api/v1/materias-curso", director, { curso: 4, division: "3", materia: "Robótica", tipo: "taller", horasSemanales: 4 });
  assert.equal(alta.status, 201);
  const id = alta.cuerpo.data.id;
  assert.equal((await pedir("POST", "/api/v1/materias-curso", director, { curso: 4, division: "3", materia: "robótica" })).status, 409);
  const cambio = await pedir("PATCH", `/api/v1/materias-curso/${id}`, director, { tipo: "aula", horasSemanales: 3 });
  assert.equal(cambio.cuerpo.data.tipo, "aula");
  assert.equal(cambio.cuerpo.data.horasSemanales, 3);
  assert.equal((await pedir("DELETE", `/api/v1/materias-curso/${id}`, director)).status, 200);
  const lista = await pedir("GET", "/api/v1/materias-curso?curso=4&division=3", director);
  assert.ok(!lista.cuerpo.data.some((item) => item.id === id));
});

test("valida curso, división, tipo y materia", async () => {
  const r = await pedir("POST", "/api/v1/materias-curso", director, { curso: 9, division: "1", materia: "" });
  assert.equal(r.status, 422);
  const r2 = await pedir("POST", "/api/v1/materias-curso", director, { curso: 4, division: "9", materia: "X", tipo: "patio" });
  assert.equal(r2.status, 422);
});

test("el preceptor consulta pero no modifica", async () => {
  assert.equal((await pedir("POST", "/api/v1/materias-curso", preceptor, { curso: 1, division: "1", materia: "Algo" })).status, 403);
});

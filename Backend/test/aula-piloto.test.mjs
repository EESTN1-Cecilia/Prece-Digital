/* Aula Prece (piloto): solo las cuentas habilitadas; aula de prueba, muro,
   trabajos, evaluaciones y calificaciones de punta a punta. */
import assert from "node:assert/strict";
import test, { after, before } from "node:test";

process.env.AULA_PILOTO_EMAILS = "director@prece.local";

const { createApp } = await import("../src/app.mjs");
const { apiRoutes } = await import("../routes/index.mjs");
const { seedAuthData } = await import("../database/seeds/auth.seed.mjs");
const { default: repositorio } = await import("../modules/aula/repositorio.mjs");
const { default: studentRepository } = await import("../modules/students/students.repository.mjs");

const PUERTO = 4041;
const base = `http://127.0.0.1:${PUERTO}`;
let servidor;
let docente;
let ajeno;

async function login(email, password) {
  const r = await fetch(`${base}/api/v1/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password }) });
  return r.json();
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
  for (const [i, apellido] of ["ACOSTA", "BUSTOS", "CACERES"].entries()) {
    studentRepository.create({ nombre: `Alumno${i}`, apellido, dni: `4600000${i}`, curso: 4, division: "3", turno: "mañana", isActive: true });
  }
  servidor = createApp(apiRoutes);
  await new Promise((listo) => servidor.listen(PUERTO, listo));
  /* En la prueba, la cuenta del piloto es la del director de los datos de ejemplo. */
  const sesion = await login("director@prece.local", "Director123!");
  docente = sesion.accessToken;
  assert.deepEqual(sesion.usuario.funcionesPiloto, ["aula"]);
  ajeno = (await login("docente@prece.local", "Docente123!")).accessToken;
});

after(async () => {
  await new Promise((listo) => servidor.close(listo));
});

test("quien no está en el piloto no puede entrar", async () => {
  assert.equal((await pedir("GET", "/api/v1/aula/aulas", ajeno)).status, 403);
  const me = await pedir("GET", "/api/v1/auth/me", ajeno);
  assert.deepEqual(me.cuerpo.data.usuario.funcionesPiloto, []);
});

test("aula de prueba con muro, trabajos, evaluación y calificaciones", async () => {
  const aula = await pedir("POST", "/api/v1/aula/aulas", docente, { anio: 4, division: "3", materia: "Matemática" });
  assert.equal(aula.status, 201, JSON.stringify(aula.cuerpo));
  const id = aula.cuerpo.data.id;
  assert.ok(aula.cuerpo.data.alumnos >= 3);

  /* Muro */
  assert.equal((await pedir("POST", `/api/v1/aula/aulas/${id}/muro`, docente, { tipo: "anuncio", texto: "El lunes hay integradora", fijada: true })).status, 201);
  assert.equal((await pedir("POST", `/api/v1/aula/aulas/${id}/muro`, docente, { tipo: "pregunta", texto: "¿Qué repasamos?", opciones: ["Inecuaciones", "Funciones"] })).status, 201);
  assert.equal((await pedir("POST", `/api/v1/aula/aulas/${id}/muro`, docente, { tipo: "pregunta", texto: "Sin opciones" })).status, 422);
  const muro = await pedir("GET", `/api/v1/aula/aulas/${id}/muro`, docente);
  assert.equal(muro.cuerpo.data.length, 2);
  assert.equal(muro.cuerpo.data[0].fijada, true);
  assert.deepEqual(muro.cuerpo.data[1].opciones, ["Inecuaciones", "Funciones"]);

  /* Trabajo */
  const trabajo = await pedir("POST", `/api/v1/aula/aulas/${id}/trabajos`, docente, { unidad: "Unidad 3: Funciones", titulo: "TP 4", consigna: "Ejercicios 1 a 8", venceEn: "2026-12-10T23:59:00-03:00", peso: 30 });
  assert.equal(trabajo.status, 201, JSON.stringify(trabajo.cuerpo));

  /* Evaluación en línea con preguntas */
  const sinCorrecta = await pedir("POST", `/api/v1/aula/aulas/${id}/evaluaciones`, docente, { titulo: "X", preguntas: [{ tipo: "opcion", enunciado: "¿?", opciones: [{ texto: "a" }, { texto: "b" }] }] });
  assert.equal(sinCorrecta.status, 422);
  const evaluacion = await pedir("POST", `/api/v1/aula/aulas/${id}/evaluaciones`, docente, {
    titulo: "Integradora", modalidad: "en_linea", fecha: "2026-12-14T08:00:00-03:00", duracionMin: 60, peso: 70,
    preguntas: [
      { tipo: "opcion", enunciado: "Pendiente de f(x)=x/3+1", puntos: 6, opciones: [{ texto: "3" }, { texto: "1/3", correcta: true }] },
      { tipo: "vf", enunciado: "La ordenada es 1", puntos: 4, respuesta: true },
      { tipo: "desarrollo", enunciado: "Problema del taxi", puntos: 10 }
    ]
  });
  assert.equal(evaluacion.status, 201, JSON.stringify(evaluacion.cuerpo));
  const detalle = await pedir("GET", `/api/v1/aula/aulas/${id}/evaluaciones/${evaluacion.cuerpo.data.id}`, docente);
  assert.equal(detalle.cuerpo.data.preguntas.length, 3);
  assert.equal(detalle.cuerpo.data.preguntas[0].opciones[1].correcta, true);
  assert.equal(detalle.cuerpo.data.preguntas[1].opciones[0].correcta, true);

  /* Notas: 8 en el TP (peso 30) y 6 en la evaluación (peso 70) -> 6,6 TEP */
  const alumnos = (await pedir("GET", `/api/v1/aula/aulas/${id}/personas`, docente)).cuerpo.data;
  const alumnoId = alumnos[0].id;
  assert.equal((await pedir("PUT", `/api/v1/aula/aulas/${id}/calificaciones`, docente, { alumnoId, actividadTipo: "trabajo", actividadId: trabajo.cuerpo.data.id, nota: 8, devolucion: "Muy bien" })).status, 200);
  assert.equal((await pedir("PUT", `/api/v1/aula/aulas/${id}/calificaciones`, docente, { alumnoId, actividadTipo: "evaluacion", actividadId: evaluacion.cuerpo.data.id, nota: 6 })).status, 200);
  assert.equal((await pedir("PUT", `/api/v1/aula/aulas/${id}/calificaciones`, docente, { alumnoId, actividadTipo: "evaluacion", actividadId: evaluacion.cuerpo.data.id, nota: 11 })).status, 422);
  const matriz = (await pedir("GET", `/api/v1/aula/aulas/${id}/calificaciones`, docente)).cuerpo.data;
  const fila = matriz.filas.find((f) => f.alumno.id === alumnoId);
  assert.equal(fila.promedio, 6.6);
  assert.equal(fila.valoracion, "TEP");
  assert.equal(matriz.actividades.length, 2);

  const lista = await pedir("GET", `/api/v1/aula/aulas/${id}/trabajos`, docente);
  assert.equal(lista.cuerpo.data[0].corregidos, 1);
  const evals = await pedir("GET", `/api/v1/aula/aulas/${id}/evaluaciones`, docente);
  assert.equal(evals.cuerpo.data[0].preguntas, 3);
  assert.equal(evals.cuerpo.data[0].puntos, 20);

  const mias = await pedir("GET", "/api/v1/aula/aulas", docente);
  assert.ok(mias.cuerpo.data.some((a) => a.id === id && a.trabajosAbiertos === 1));
});

test("un docente solo abre aulas de prueba en sus cursos", async () => {
  /* El docente de los datos de ejemplo, habilitado en el piloto solo para esta prueba. */
  process.env.AULA_PILOTO_EMAILS = "director@prece.local,docente@prece.local";
  const lista = await pedir("GET", "/api/v1/aula/aulas", ajeno);
  assert.equal(lista.status, 200);
  const propios = lista.cuerpo.cursosParaPrueba;
  assert.ok(propios.length > 0 && propios.length < 20, "el docente tiene un alcance acotado");
  const ajenoCurso = ["4-3", "7-1", "6-2"].map((c) => c.split("-")).find(([a, d]) => !propios.some((p) => p.anio === Number(a) && p.division === d));
  const rechazo = await pedir("POST", "/api/v1/aula/aulas", ajeno, { anio: Number(ajenoCurso[0]), division: ajenoCurso[1], materia: "Matemática" });
  assert.equal(rechazo.status, 422);
  assert.match(rechazo.cuerpo.error.details[0].message, /no es uno de tus cursos/);
  const propio = await pedir("POST", "/api/v1/aula/aulas", ajeno, { anio: propios[0].anio, division: propios[0].division, materia: "Matemática" });
  assert.equal(propio.status, 201, JSON.stringify(propio.cuerpo));
  process.env.AULA_PILOTO_EMAILS = "director@prece.local";
});

test("un aula ajena no se puede abrir", async () => {
  assert.equal((await pedir("GET", "/api/v1/aula/aulas/999999", docente)).status, 404);
});

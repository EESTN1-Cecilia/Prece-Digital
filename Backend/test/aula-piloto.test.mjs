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

/* Drive simulado: el docente ya conecto su cuenta y Google responde lo justo para subir y compartir. */
process.env.GOOGLE_CLIENT_ID = "cliente-prueba.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_SECRET = "secreto-prueba";
process.env.GOOGLE_REDIRECT_URI = "http://localhost/api/v1/aula/drive/callback";
process.env.DRIVE_TOKEN_KEY = "ab".repeat(32);
const { cifrar } = await import("../modules/aula/drive.service.mjs");
const fetchReal = globalThis.fetch;
const subidasADrive = [];
function driveSimulado(url, opciones = {}) {
  const direccion = String(url);
  if (!/googleapis\.com/.test(direccion)) return fetchReal(url, opciones);
  const responder = (cuerpo, estado = 200) => Promise.resolve(new Response(JSON.stringify(cuerpo), { status: estado }));
  if (direccion.includes("/token")) return responder({ access_token: "acceso-prueba" });
  if (direccion.includes("/upload/drive/v3/files")) {
    subidasADrive.push(Buffer.from(opciones.body).toString("utf8"));
    return responder({ id: `drive-${subidasADrive.length}`, webViewLink: `https://drive.google.com/file/d/drive-${subidasADrive.length}/view` });
  }
  if (direccion.endsWith("/permissions")) return responder({ id: "permiso" });
  if (direccion.includes("/drive/v3/files") && opciones.method === "POST") return responder({ id: "carpeta-1" });
  return responder({ ok: true });
}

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
  globalThis.fetch = driveSimulado;
  servidor = createApp(apiRoutes);
  await new Promise((listo) => servidor.listen(PUERTO, listo));
  /* En la prueba, la cuenta del piloto es la del director de los datos de ejemplo. */
  const sesion = await login("director@prece.local", "Director123!");
  docente = sesion.accessToken;
  assert.deepEqual(sesion.usuario.funcionesPiloto, ["aula"]);
  ajeno = (await login("docente@prece.local", "Docente123!")).accessToken;
});

after(async () => {
  globalThis.fetch = fetchReal;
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
  /* La devolución admite formato, pero se limpia (sin scripts) y tiene tope de 2.000 caracteres. */
  const rutaNotas = `/api/v1/aula/aulas/${id}/calificaciones`;
  const base = { alumnoId, actividadTipo: "trabajo", actividadId: trabajo.cuerpo.data.id, nota: 8 };
  assert.equal((await pedir("PUT", rutaNotas, docente, { ...base, devolucion: "<p><b>Muy bien</b><script>alert(1)</script></p>" })).status, 200);
  assert.equal((await pedir("PUT", rutaNotas, docente, { ...base, devolucion: "a".repeat(2001) })).status, 422);
  const conFormato = (await pedir("GET", rutaNotas, docente)).cuerpo.data.filas.find((f) => f.alumno.id === alumnoId).notas[`trabajo-${trabajo.cuerpo.data.id}`];
  assert.match(conFormato.devolucion, /<(b|strong)>Muy bien<\/(b|strong)>/);
  assert.doesNotMatch(conFormato.devolucion, /<script/i);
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

test("muro y trabajos con formato, enlace y archivos adjuntos (5 MB)", async () => {
  const aula = (await pedir("POST", "/api/v1/aula/aulas", docente, { anio: 4, division: "3", materia: "Física" })).cuerpo.data;
  const pdf = `data:application/pdf;base64,${Buffer.from("%PDF-1.4 guia de prueba").toString("base64")}`;
  /* Sin Drive conectado no se puede adjuntar. */
  const sinDrive = await pedir("POST", `/api/v1/aula/aulas/${aula.id}/archivos`, docente, { nombre: "Guía 1.pdf", dataUrl: pdf });
  assert.equal(sinDrive.status, 409);
  assert.match(sinDrive.cuerpo.error.message, /Conectá tu Google Drive/);
  assert.deepEqual((await pedir("GET", "/api/v1/aula/drive/estado", docente)).cuerpo.data, { configurado: true, conectado: false, googleEmail: null });
  await repositorio.crear("cuentasDrive", { docenteEmail: "director@prece.local", googleEmail: "director@prece.local", refreshToken: cifrar("renovacion-prueba", Buffer.from(process.env.DRIVE_TOKEN_KEY, "hex")), carpetaId: null });
  assert.deepEqual((await pedir("GET", "/api/v1/aula/drive/estado", docente)).cuerpo.data, { configurado: true, conectado: true, googleEmail: "director@prece.local" });

  const subido = await pedir("POST", `/api/v1/aula/aulas/${aula.id}/archivos`, docente, { nombre: "Guía 1.pdf", tipo: "application/pdf", dataUrl: pdf });
  assert.equal(subido.status, 201, JSON.stringify(subido.cuerpo));
  assert.deepEqual(subido.cuerpo.data, { id: subido.cuerpo.data.id, nombre: "Guía 1.pdf", tipo: "application/pdf", tamano: 23, enlace: "https://drive.google.com/file/d/drive-1/view" });
  assert.match(subidasADrive[0], /"name":"Guía 1.pdf"/, "el archivo viaja al Drive del docente");
  assert.match(subidasADrive[0], /%PDF-1\.4 guia de prueba/);

  /* El contenido tiene que corresponder a la extension y no pasar de 5 MB. */
  const falso = await pedir("POST", `/api/v1/aula/aulas/${aula.id}/archivos`, docente, { nombre: "virus.pdf", dataUrl: `data:application/pdf;base64,${Buffer.from("MZ ejecutable").toString("base64")}` });
  assert.equal(falso.status, 422);
  const exe = await pedir("POST", `/api/v1/aula/aulas/${aula.id}/archivos`, docente, { nombre: "programa.exe", dataUrl: pdf });
  assert.equal(exe.status, 422);
  const grande = Buffer.alloc(5 * 1024 * 1024 + 1, 0x41);
  grande.write("%PDF");
  const pesado = await pedir("POST", `/api/v1/aula/aulas/${aula.id}/archivos`, docente, { nombre: "grande.pdf", dataUrl: `data:application/pdf;base64,${grande.toString("base64")}` });
  assert.equal(pesado.status, 422);
  assert.match(pesado.cuerpo.error.details[0].message, /5 MB/);

  /* Publicacion con formato: lo peligroso se descarta y queda el formato permitido. */
  const post = await pedir("POST", `/api/v1/aula/aulas/${aula.id}/muro`, docente, {
    tipo: "material",
    texto: '<h3 style="text-align:center">Guía</h3><p>Leer <b>antes</b> del lunes<script>alert(1)</script><img src=x onerror=alert(1)></p>',
    enlace: "https://drive.google.com/guia",
    archivoIds: [subido.cuerpo.data.id]
  });
  assert.equal(post.status, 201, JSON.stringify(post.cuerpo));
  const muro = (await pedir("GET", `/api/v1/aula/aulas/${aula.id}/muro`, docente)).cuerpo.data;
  assert.equal(muro[0].texto, '<h3 style="text-align: center">Guía</h3><p>Leer <strong>antes</strong> del lunes</p>');
  assert.equal(muro[0].enlace, "https://drive.google.com/guia");
  assert.deepEqual(muro[0].archivos.map((a) => a.nombre), ["Guía 1.pdf"]);

  /* Un adjunto ya publicado no se reutiliza ni se borra suelto; se abre con su enlace de Drive. */
  assert.equal((await pedir("POST", `/api/v1/aula/aulas/${aula.id}/muro`, docente, { texto: "otra", archivoIds: [subido.cuerpo.data.id] })).status, 422);
  assert.equal((await pedir("DELETE", `/api/v1/aula/aulas/${aula.id}/archivos/${subido.cuerpo.data.id}`, docente)).status, 409);
  const descarga = await pedir("GET", `/api/v1/aula/aulas/${aula.id}/archivos/${subido.cuerpo.data.id}`, docente);
  assert.equal(descarga.cuerpo.data.enlace, "https://drive.google.com/file/d/drive-1/view");
  assert.equal(descarga.cuerpo.data.dataUrl, undefined, "en Prece no queda el contenido: solo el enlace");
  assert.equal((await pedir("POST", `/api/v1/aula/aulas/${aula.id}/muro`, docente, { texto: "<p><br></p>" })).status, 422, "un texto vacío con formato no se publica");

  /* Trabajo con consigna con formato y adjunto. */
  const otro = (await pedir("POST", `/api/v1/aula/aulas/${aula.id}/archivos`, docente, { nombre: "tabla.png", dataUrl: `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2]).toString("base64")}` })).cuerpo.data;
  const sinUsar = (await pedir("POST", `/api/v1/aula/aulas/${aula.id}/archivos`, docente, { nombre: "borrador.png", dataUrl: `data:image/png;base64,${Buffer.from([0x89, 0x50, 0x4e, 0x47, 3]).toString("base64")}` })).cuerpo.data;
  assert.equal((await pedir("DELETE", `/api/v1/aula/aulas/${aula.id}/archivos/${sinUsar.id}`, docente)).status, 200);
  const trabajo = await pedir("POST", `/api/v1/aula/aulas/${aula.id}/trabajos`, docente, { titulo: "TP 1", consigna: '<ul><li><span style="background-color: rgb(253, 230, 138)">Resolver</span></li></ul>', archivoIds: [otro.id] });
  assert.equal(trabajo.status, 201, JSON.stringify(trabajo.cuerpo));
  const trabajos = (await pedir("GET", `/api/v1/aula/aulas/${aula.id}/trabajos`, docente)).cuerpo.data;
  assert.equal(trabajos[0].consigna, '<ul><li><span style="background-color: #fde68a">Resolver</span></li></ul>');
  assert.deepEqual(trabajos[0].archivos.map((a) => a.tipo), ["image/png"]);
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

test("muro: orden manual, edición con fecha, recordatorio con fecha y encabezado del aula", async () => {
  const aula = (await pedir("POST", "/api/v1/aula/aulas", docente, { anio: 4, division: "3", materia: "Dibujo" })).cuerpo.data;
  const ruta = `/api/v1/aula/aulas/${aula.id}`;
  const publicar = async (cuerpo) => {
    const r = await pedir("POST", `${ruta}/muro`, docente, cuerpo);
    assert.equal(r.status, 201, JSON.stringify(r.cuerpo));
    return r.cuerpo.data;
  };
  const titulos = async () => (await pedir("GET", `${ruta}/muro`, docente)).cuerpo.data.map((p) => p.titulo);

  const a = await publicar({ tipo: "anuncio", titulo: "A", texto: "<p>uno</p>" });
  const b = await publicar({ tipo: "anuncio", titulo: "B", texto: "<p>dos</p>" });
  const c = await publicar({ tipo: "recordatorio", titulo: "C", texto: "<p>tres</p>", paraFecha: "2026-12-11" });
  assert.equal(c.paraFecha, "2026-12-11");
  assert.equal((await pedir("POST", `${ruta}/muro`, docente, { tipo: "recordatorio", texto: "<p>x</p>", paraFecha: "2026-02-31" })).status, 422);
  assert.deepEqual(await titulos(), ["C", "B", "A"], "las nuevas van arriba");

  /* Orden manual: se guarda y lo fijado sigue primero. */
  assert.equal((await pedir("POST", `${ruta}/muro/orden`, docente, { ids: [a.id, c.id, b.id] })).status, 200);
  assert.deepEqual(await titulos(), ["A", "C", "B"]);
  assert.equal((await pedir("POST", `${ruta}/muro/orden`, docente, { ids: [a.id, c.id] })).status, 200, "puede mandar solo parte: las que conoce");
  assert.equal((await pedir("POST", `${ruta}/muro/orden`, docente, { ids: [a.id, a.id] })).status, 422);
  assert.equal((await pedir("POST", `${ruta}/muro/orden`, docente, { ids: ["999999"] })).status, 422);
  assert.equal((await pedir("PATCH", `${ruta}/muro/${b.id}`, docente, { fijada: true })).status, 200);
  assert.deepEqual((await titulos())[0], "B");
  const sinEditar = (await pedir("GET", `${ruta}/muro`, docente)).cuerpo.data.find((p) => p.titulo === "B");
  assert.ok(!sinEditar.editadoEn, "fijar no cuenta como editar");

  /* Editar: cambia el contenido y deja la hora de edición del servidor. */
  const editada = await pedir("PATCH", `${ruta}/muro/${c.id}`, docente, { titulo: "C2", texto: "<p><b>nuevo</b></p>", paraFecha: "2026-12-18" });
  assert.equal(editada.status, 200, JSON.stringify(editada.cuerpo));
  const luego = (await pedir("GET", `${ruta}/muro`, docente)).cuerpo.data.find((p) => p.id === c.id);
  assert.equal(luego.titulo, "C2");
  assert.equal(luego.paraFecha, "2026-12-18");
  assert.match(luego.texto, /nuevo/);
  assert.ok(luego.editadoEn, "queda la fecha y hora de la edición");
  assert.equal((await pedir("PATCH", `${ruta}/muro/${c.id}`, docente, { texto: "<p></p>" })).status, 422);

  /* Encabezado: valores por defecto y personalización. */
  const inicial = (await pedir("GET", ruta, docente)).cuerpo.data.encabezado;
  assert.deepEqual(inicial, { portadaImagen: null, iconoImagen: null, conPortadaPropia: false, conIconoPropio: false, icono: "libro", portada: "prece", nombre: "Dibujo", frase: "", mostrar: { docente: true, curso: true, companeros: true, vencimiento: false } });
  const cambio = await pedir("PATCH", `${ruta}/encabezado`, docente, { icono: "palette", portada: "aurora", nombre: "Arte y diseño", frase: "Creá y expresá", mostrar: { docente: false, vencimiento: true } });
  assert.equal(cambio.status, 200, JSON.stringify(cambio.cuerpo));
  const personalizado = (await pedir("GET", ruta, docente)).cuerpo.data.encabezado;
  assert.deepEqual(personalizado, { portadaImagen: null, iconoImagen: null, conPortadaPropia: false, conIconoPropio: false, icono: "palette", portada: "aurora", nombre: "Arte y diseño", frase: "Creá y expresá", mostrar: { docente: false, curso: true, companeros: true, vencimiento: true } });
  assert.equal((await pedir("PATCH", `${ruta}/encabezado`, docente, { icono: "inexistente" })).status, 422);
  assert.equal((await pedir("PATCH", `${ruta}/encabezado`, docente, { portada: "inexistente" })).status, 422);
  /* Imagen propia: solo data URL de imagen; se ve en el detalle y se puede quitar. */
  const pixel = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
  assert.equal((await pedir("PATCH", `${ruta}/encabezado`, docente, { portadaImagen: pixel, iconoImagen: pixel })).status, 200);
  const conImagen = (await pedir("GET", ruta, docente)).cuerpo.data.encabezado;
  assert.equal(conImagen.portadaImagen, pixel);
  assert.equal(conImagen.conIconoPropio, true);
  const listado = (await pedir("GET", "/api/v1/aula/aulas", docente)).cuerpo.data.find((a) => a.id === aula.id);
  assert.equal(listado.encabezado.portadaImagen, null, "el listado no carga las imágenes");
  assert.equal(listado.encabezado.conPortadaPropia, true);
  for (const malo of ["javascript:alert(1)", "data:text/html;base64,PGI+", "data:image/svg+xml;base64,PHN2Zz4=", `data:image/png;base64,${"A".repeat(400000)}`, 5]) {
    assert.equal((await pedir("PATCH", `${ruta}/encabezado`, docente, { portadaImagen: malo })).status, 422, String(malo).slice(0, 30));
  }
  assert.equal((await pedir("PATCH", `${ruta}/encabezado`, docente, { portadaImagen: null })).status, 200);
  assert.equal((await pedir("GET", ruta, docente)).cuerpo.data.encabezado.portadaImagen, null);
  assert.equal((await pedir("PATCH", `${ruta}/encabezado`, docente, { icono: "cohete", portada: "olasdobles" })).status, 200, "íconos y portadas nuevos");
  assert.equal((await pedir("PATCH", `${ruta}/encabezado`, ajeno, { nombre: "x" })).status, 403, "fuera del piloto no entra");
});

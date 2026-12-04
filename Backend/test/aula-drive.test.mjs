/* Aula Prece: conexion con el Google Drive del docente (OAuth, cuenta correcta, tokens cifrados). */
import assert from "node:assert/strict";
import test, { after, before } from "node:test";

process.env.AULA_PILOTO_EMAILS = "director@prece.local";
process.env.GOOGLE_CLIENT_ID = "cliente-prueba.apps.googleusercontent.com";
process.env.GOOGLE_CLIENT_SECRET = "secreto-prueba";
process.env.GOOGLE_REDIRECT_URI = "https://precedigital.eestn1.com/api/v1/aula/drive/callback";
process.env.DRIVE_TOKEN_KEY = "cd".repeat(32);

const { createApp } = await import("../src/app.mjs");
const { apiRoutes } = await import("../routes/index.mjs");
const { seedAuthData } = await import("../database/seeds/auth.seed.mjs");
const { default: repositorio } = await import("../modules/aula/repositorio.mjs");
const { cifrar, descifrar, firmarEstado, leerEstado, configuracion } = await import("../modules/aula/drive.service.mjs");

const PUERTO = 4042;
const base = `http://127.0.0.1:${PUERTO}`;
const fetchReal = globalThis.fetch;
const clave = Buffer.from(process.env.DRIVE_TOKEN_KEY, "hex");
let servidor;
let token;
let respuestaGoogle;
const llamadasGoogle = [];

const idToken = (datos) => `x.${Buffer.from(JSON.stringify(datos)).toString("base64url")}.y`;

before(async () => {
  await seedAuthData();
  repositorio.vaciar?.();
  globalThis.fetch = (url, opciones = {}) => {
    if (!/googleapis\.com/.test(String(url))) return fetchReal(url, opciones);
    llamadasGoogle.push({ url: String(url), cuerpo: String(opciones.body ?? "") });
    return Promise.resolve(new Response(JSON.stringify(respuestaGoogle ?? {}), { status: 200 }));
  };
  servidor = createApp(apiRoutes);
  await new Promise((listo) => servidor.listen(PUERTO, listo));
  const r = await fetchReal(`${base}/api/v1/auth/login`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "director@prece.local", password: "Director123!" }) });
  token = (await r.json()).accessToken;
});

after(async () => {
  globalThis.fetch = fetchReal;
  await new Promise((listo) => servidor.close(listo));
});

const api = async (metodo, ruta) => {
  const r = await fetchReal(`${base}${ruta}`, { method: metodo, headers: { authorization: `Bearer ${token}` }, redirect: "manual" });
  return { status: r.status, cuerpo: await r.json().catch(() => null), ubicacion: r.headers.get("location") };
};

test("los tokens se guardan cifrados y no se pueden alterar", () => {
  const guardado = cifrar("1//renovacion-secreta", clave);
  assert.ok(!guardado.includes("renovacion"));
  assert.equal(descifrar(guardado, clave), "1//renovacion-secreta");
  const alterado = `${guardado.slice(0, -2)}AA`;
  assert.throws(() => descifrar(alterado, clave));
  assert.throws(() => descifrar(guardado, Buffer.alloc(32, 1)));
});

test("el state firma el correo, vence y no se puede falsificar", () => {
  const estado = firmarEstado("Director@Prece.local", clave, 1000);
  assert.deepEqual(leerEstado(estado, clave, 2000), { email: "director@prece.local" });
  assert.equal(leerEstado(estado, clave, 1000 + 11 * 60 * 1000), null, "vence a los 10 minutos");
  assert.equal(leerEstado(estado, Buffer.alloc(32, 7), 2000), null, "otra clave no lo valida");
  const [carga, firma] = estado.split(".");
  const otraCarga = Buffer.from(JSON.stringify({ e: "otro@abc.gob.ar", x: 9e15, n: "1" })).toString("base64url");
  assert.equal(leerEstado(`${otraCarga}.${firma}`, clave, 2000), null);
  assert.equal(leerEstado(`${carga}.`, clave), null);
});

test("sin configuración la conexión responde 503 y el estado lo informa", async () => {
  const guardada = process.env.GOOGLE_CLIENT_SECRET;
  process.env.GOOGLE_CLIENT_SECRET = "";
  assert.equal(configuracion().completa, false);
  assert.deepEqual((await api("GET", "/api/v1/aula/drive/estado")).cuerpo.data, { configurado: false, conectado: false, googleEmail: null });
  assert.equal((await api("GET", "/api/v1/aula/drive/conectar")).status, 503);
  process.env.GOOGLE_CLIENT_SECRET = guardada;
});

test("la URL de conexión pide solo drive.file y el correo, con state firmado", async () => {
  const { status, cuerpo } = await api("GET", "/api/v1/aula/drive/conectar");
  assert.equal(status, 200);
  const url = new URL(cuerpo.data.url);
  assert.equal(url.origin + url.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(url.searchParams.get("scope"), "openid email https://www.googleapis.com/auth/drive.file");
  assert.equal(url.searchParams.get("access_type"), "offline");
  assert.equal(url.searchParams.get("login_hint"), "director@prece.local");
  assert.deepEqual(leerEstado(url.searchParams.get("state"), clave), { email: "director@prece.local" });
});

test("el callback conecta solo la cuenta con el mismo correo y guarda el token cifrado", async () => {
  const state = (await api("GET", "/api/v1/aula/drive/conectar")).cuerpo.data.url.match(/state=([^&]+)/)[1];
  const alCallback = (extra = "") => api("GET", `/api/v1/aula/drive/callback?code=codigo&state=${state}${extra}`);

  /* Otra cuenta de Google: se rechaza y no queda nada guardado. */
  respuestaGoogle = { refresh_token: "1//otra", access_token: "a", scope: "openid email https://www.googleapis.com/auth/drive.file", id_token: idToken({ email: "alguien@gmail.com", email_verified: true, aud: process.env.GOOGLE_CLIENT_ID }) };
  let respuesta = await alCallback();
  assert.equal(respuesta.status, 302);
  assert.equal(respuesta.ubicacion, "/?drive=error&motivo=otra_cuenta#/aula");
  assert.equal((await api("GET", "/api/v1/aula/drive/estado")).cuerpo.data.conectado, false);

  /* El docente destildó el permiso de Drive. */
  respuestaGoogle = { refresh_token: "1//sin", access_token: "a", scope: "openid email", id_token: idToken({ email: "director@prece.local", email_verified: true, aud: process.env.GOOGLE_CLIENT_ID }) };
  respuesta = await alCallback();
  assert.equal(respuesta.ubicacion, "/?drive=error&motivo=sin_permiso#/aula");

  /* Un state inventado no conecta a nadie. */
  respuesta = await api("GET", "/api/v1/aula/drive/callback?code=codigo&state=inventado");
  assert.equal(respuesta.ubicacion, "/?drive=error&motivo=estado_invalido#/aula");

  /* Cancelado en la pantalla de Google. */
  respuesta = await alCallback("&error=access_denied");
  assert.equal(respuesta.ubicacion, "/?drive=error&motivo=cancelado#/aula");

  /* La cuenta correcta: queda conectada y el token cifrado. */
  respuestaGoogle = { refresh_token: "1//renovacion-buena", access_token: "a", scope: "openid email https://www.googleapis.com/auth/drive.file", id_token: idToken({ email: "Director@prece.local", email_verified: true, aud: process.env.GOOGLE_CLIENT_ID }) };
  respuesta = await alCallback();
  assert.equal(respuesta.ubicacion, "/?drive=ok#/aula");
  assert.deepEqual((await api("GET", "/api/v1/aula/drive/estado")).cuerpo.data, { configurado: true, conectado: true, googleEmail: "director@prece.local" });
  const [cuenta] = await repositorio.listar("cuentasDrive", { docenteEmail: "director@prece.local" });
  assert.ok(!cuenta.refreshToken.includes("renovacion"));
  assert.equal(descifrar(cuenta.refreshToken, clave), "1//renovacion-buena");
});

test("desconectar revoca el permiso en Google y olvida la cuenta", async () => {
  llamadasGoogle.length = 0;
  const respuesta = await api("DELETE", "/api/v1/aula/drive");
  assert.equal(respuesta.status, 200);
  assert.ok(llamadasGoogle.some((l) => l.url.includes("/revoke") && l.cuerpo.includes("1%2F%2Frenovacion-buena")));
  assert.equal((await api("GET", "/api/v1/aula/drive/estado")).cuerpo.data.conectado, false);
});

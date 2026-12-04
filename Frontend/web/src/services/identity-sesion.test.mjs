/* La sesion de la web conserva las funciones en prueba que habilita el servidor. */
import assert from "node:assert/strict";
import test, { afterEach } from "node:test";

const almacen = new Map();
globalThis.window = { localStorage: { getItem: (k) => almacen.get(k) ?? null, setItem: (k, v) => almacen.set(k, String(v)), removeItem: (k) => almacen.delete(k) } };

const { iniciarSesion } = await import("./identity-api.js");
const fetchOriginal = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = fetchOriginal;
  almacen.clear();
});

function sesionDelServidor(funcionesPiloto) {
  const usuario = { id: "u1", email: "pgareis@abc.gob.ar", displayName: "P Gareis", assignments: [{ role: "docente" }], ...(funcionesPiloto ? { funcionesPiloto } : {}) };
  globalThis.fetch = async () => ({ ok: true, status: 200, json: async () => ({ accessToken: "a", refreshToken: "r", usuario, roles: ["docente"], permisos: [] }) });
}

test("el usuario de la sesión trae funcionesPiloto", async () => {
  sesionDelServidor(["aula"]);
  const { data } = await iniciarSesion({ email: "pgareis@abc.gob.ar", password: "x" });
  assert.deepEqual(data.usuario.funcionesPiloto, ["aula"]);
});

test("sin funciones en prueba queda una lista vacía", async () => {
  sesionDelServidor(undefined);
  const { data } = await iniciarSesion({ email: "otro@abc.gob.ar", password: "x" });
  assert.deepEqual(data.usuario.funcionesPiloto, []);
});

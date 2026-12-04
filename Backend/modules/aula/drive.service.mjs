/* Conexion de cada docente con SU Google Drive (Aula Prece, piloto).

   - Permiso minimo: drive.file (solo los archivos que crea Prece) + el correo de la cuenta.
   - La cuenta de Google tiene que ser la misma del correo con el que entra a Prece.
   - El token de renovacion se guarda cifrado (AES-256-GCM, clave DRIVE_TOKEN_KEY).
   - Prece guarda solo nombre, tamano y enlace; el archivo vive en la carpeta "Prece Digital"
     del Drive del docente.

   Variables: GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REDIRECT_URI, DRIVE_TOKEN_KEY (64 hex). */

import crypto from "node:crypto";
import repositorio from "./repositorio.mjs";
import { conflicto, errorHttp } from "../../utils/api-error.mjs";

const URL_AUTORIZAR = "https://accounts.google.com/o/oauth2/v2/auth";
const URL_TOKEN = "https://oauth2.googleapis.com/token";
const URL_REVOCAR = "https://oauth2.googleapis.com/revoke";
const API_DRIVE = "https://www.googleapis.com/drive/v3";
const API_SUBIDA = "https://www.googleapis.com/upload/drive/v3/files";
const SCOPE_DRIVE = "https://www.googleapis.com/auth/drive.file";
const SCOPES = ["openid", "email", SCOPE_DRIVE];
const NOMBRE_CARPETA = "Prece Digital";
const VIGENCIA_ESTADO_MS = 10 * 60 * 1000;
/* La web usa rutas con # (#/aula): el resultado viaja antes del # para que se pueda leer en location.search. */
const DESTINO_WEB = "/";
const HASH_AULA = "#/aula";

const emailDe = (valor) => String(valor ?? "").trim().toLowerCase();

export function configuracion() {
  const clave = String(process.env.DRIVE_TOKEN_KEY ?? "");
  const config = {
    clientId: String(process.env.GOOGLE_CLIENT_ID ?? "").trim(),
    clientSecret: String(process.env.GOOGLE_CLIENT_SECRET ?? "").trim(),
    redirectUri: String(process.env.GOOGLE_REDIRECT_URI ?? "").trim(),
    clave: /^[0-9a-f]{64}$/i.test(clave) ? Buffer.from(clave, "hex") : null
  };
  config.completa = Boolean(config.clientId && config.clientSecret && config.redirectUri && config.clave);
  return config;
}

function exigirConfiguracion() {
  const config = configuracion();
  if (!config.completa) throw errorHttp(503, "DRIVE_NOT_CONFIGURED", "La conexión con Google Drive todavía no está configurada en el servidor.");
  return config;
}

/* ---------- cifrado y estado firmado ---------- */

const b64 = (buffer) => Buffer.from(buffer).toString("base64url");

export function cifrar(textoPlano, clave) {
  const iv = crypto.randomBytes(12);
  const cifrador = crypto.createCipheriv("aes-256-gcm", clave, iv);
  const datos = Buffer.concat([cifrador.update(String(textoPlano), "utf8"), cifrador.final()]);
  return ["v1", b64(iv), b64(cifrador.getAuthTag()), b64(datos)].join(".");
}

export function descifrar(token, clave) {
  const [version, iv, tag, datos] = String(token ?? "").split(".");
  if (version !== "v1" || !iv || !tag || !datos) throw new Error("Token cifrado invalido.");
  const descifrador = crypto.createDecipheriv("aes-256-gcm", clave, Buffer.from(iv, "base64url"));
  descifrador.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([descifrador.update(Buffer.from(datos, "base64url")), descifrador.final()]).toString("utf8");
}

const firmar = (carga, clave) => crypto.createHmac("sha256", clave).update(`estado.${carga}`).digest("base64url");

/* `state` de OAuth: lleva el correo del docente que pidio conectar y vence a los 10 minutos.
   El callback no trae sesion (es una navegacion que viene de Google), asi que se identifica por aca. */
export function firmarEstado(email, clave, ahora = Date.now()) {
  const carga = b64(JSON.stringify({ e: emailDe(email), x: ahora + VIGENCIA_ESTADO_MS, n: crypto.randomBytes(8).toString("hex") }));
  return `${carga}.${firmar(carga, clave)}`;
}

export function leerEstado(estado, clave, ahora = Date.now()) {
  const [carga, firma] = String(estado ?? "").split(".");
  if (!carga || !firma) return null;
  const esperada = Buffer.from(firmar(carga, clave));
  const recibida = Buffer.from(firma);
  if (esperada.length !== recibida.length || !crypto.timingSafeEqual(esperada, recibida)) return null;
  try {
    const datos = JSON.parse(Buffer.from(carga, "base64url").toString("utf8"));
    return datos.x > ahora && datos.e ? { email: datos.e } : null;
  } catch {
    return null;
  }
}

/* ---------- Google ---------- */

async function pedirJson(url, opciones, mensajeError) {
  let respuesta;
  try {
    respuesta = await globalThis.fetch(url, opciones);
  } catch {
    throw errorHttp(502, "DRIVE_UNREACHABLE", "No se pudo hablar con Google. Probá de nuevo en un momento.");
  }
  const texto = await respuesta.text();
  let cuerpo = null;
  try {
    cuerpo = texto ? JSON.parse(texto) : null;
  } catch {
    cuerpo = null;
  }
  if (!respuesta.ok) {
    const error = new Error(mensajeError ?? "Google rechazó el pedido.");
    error.estadoGoogle = respuesta.status;
    error.codigoGoogle = cuerpo?.error?.status ?? cuerpo?.error ?? null;
    throw error;
  }
  return cuerpo;
}

const formulario = (campos) => new URLSearchParams(campos).toString();

function datosDelIdToken(idToken) {
  try {
    return JSON.parse(Buffer.from(String(idToken).split(".")[1], "base64url").toString("utf8"));
  } catch {
    return null;
  }
}

async function cuentaDe(email) {
  const [cuenta] = await repositorio.listar("cuentasDrive", { docenteEmail: emailDe(email) });
  return cuenta ?? null;
}

async function tokenDeAcceso(email, config) {
  const cuenta = await cuentaDe(email);
  if (!cuenta) throw conflicto("Conectá tu Google Drive para adjuntar archivos.");
  try {
    const respuesta = await pedirJson(URL_TOKEN, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: formulario({ client_id: config.clientId, client_secret: config.clientSecret, grant_type: "refresh_token", refresh_token: descifrar(cuenta.refreshToken, config.clave) })
    });
    return { cuenta, token: respuesta.access_token };
  } catch (error) {
    if (error.estadoGoogle === 400 || error.estadoGoogle === 401) {
      await repositorio.borrar("cuentasDrive", cuenta.id);
      throw conflicto("Tu conexión con Google Drive venció. Volvé a conectarla.");
    }
    throw error.esperado ? error : errorHttp(502, "DRIVE_UNREACHABLE", "No se pudo usar Google Drive. Probá de nuevo en un momento.");
  }
}

/* ---------- API para el servicio y el controlador ---------- */

export const driveService = {
  async estado(user) {
    const config = configuracion();
    const cuenta = config.completa ? await cuentaDe(user?.email) : null;
    return { statusCode: 200, body: { data: { configurado: config.completa, conectado: Boolean(cuenta), googleEmail: cuenta?.googleEmail ?? null } } };
  },

  async urlConexion(user) {
    const config = exigirConfiguracion();
    const email = emailDe(user?.email);
    const url = `${URL_AUTORIZAR}?${formulario({
      client_id: config.clientId,
      redirect_uri: config.redirectUri,
      response_type: "code",
      scope: SCOPES.join(" "),
      access_type: "offline",
      prompt: "consent",
      login_hint: email,
      state: firmarEstado(email, config.clave)
    })}`;
    return { statusCode: 200, body: { data: { url } } };
  },

  /* Google vuelve aca con ?code&state (o ?error si el docente cancelo). Siempre responde con una
     redireccion a Aula Prece con ?drive=ok o ?drive=error&motivo=... */
  async callback(consulta) {
    const volver = (resultado, motivo) => ({ statusCode: 302, body: {}, redirect: `${DESTINO_WEB}?${formulario(motivo ? { drive: resultado, motivo } : { drive: resultado })}${HASH_AULA}` });
    const config = configuracion();
    if (!config.completa) return volver("error", "no_configurado");
    const estado = leerEstado(consulta?.get?.("state"), config.clave);
    if (!estado) return volver("error", "estado_invalido");
    if (consulta.get("error") || !consulta.get("code")) return volver("error", "cancelado");

    let respuesta;
    try {
      respuesta = await pedirJson(URL_TOKEN, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: formulario({ code: consulta.get("code"), client_id: config.clientId, client_secret: config.clientSecret, redirect_uri: config.redirectUri, grant_type: "authorization_code" })
      });
    } catch {
      return volver("error", "google");
    }

    const identidad = datosDelIdToken(respuesta?.id_token);
    const googleEmail = emailDe(identidad?.email);
    if (!googleEmail || identidad?.email_verified === false || identidad?.aud !== config.clientId) return volver("error", "google");
    if (googleEmail !== estado.email) {
      if (respuesta.access_token) await pedirJson(URL_REVOCAR, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: formulario({ token: respuesta.refresh_token ?? respuesta.access_token }) }).catch(() => null);
      return volver("error", "otra_cuenta");
    }
    if (!String(respuesta.scope ?? "").split(" ").includes(SCOPE_DRIVE)) return volver("error", "sin_permiso");
    if (!respuesta.refresh_token) return volver("error", "google");

    const campos = { googleEmail, refreshToken: cifrar(respuesta.refresh_token, config.clave), carpetaId: null };
    const previa = await cuentaDe(estado.email);
    if (previa) await repositorio.actualizar("cuentasDrive", previa.id, campos);
    else await repositorio.crear("cuentasDrive", { docenteEmail: estado.email, ...campos });
    return volver("ok");
  },

  async desconectar(user) {
    const config = configuracion();
    const cuenta = config.completa ? await cuentaDe(user?.email) : null;
    if (cuenta) {
      try {
        await pedirJson(URL_REVOCAR, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: formulario({ token: descifrar(cuenta.refreshToken, config.clave) }) });
      } catch {
        /* Si Google no responde, igual se olvida la conexion de este lado. */
      }
      await repositorio.borrar("cuentasDrive", cuenta.id);
    }
    return { statusCode: 200, body: { data: { conectado: false } } };
  },

  async estaConectado(email) {
    return configuracion().completa && Boolean(await cuentaDe(email));
  },

  /* Sube un archivo a la carpeta "Prece Digital" del Drive del docente y lo deja visible con el enlace. */
  async subir(email, { nombre, tipo, contenido }) {
    const config = exigirConfiguracion();
    const { cuenta, token } = await tokenDeAcceso(email, config);
    const auth = { Authorization: `Bearer ${token}` };
    const carpetaId = await carpetaDe(cuenta, auth);

    const limite = `prece-${crypto.randomBytes(12).toString("hex")}`;
    const cuerpo = Buffer.concat([
      Buffer.from(`--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ name: nombre, parents: [carpetaId] })}\r\n--${limite}\r\nContent-Type: ${tipo}\r\n\r\n`),
      contenido,
      Buffer.from(`\r\n--${limite}--`)
    ]);
    try {
      const archivo = await pedirJson(`${API_SUBIDA}?${formulario({ uploadType: "multipart", fields: "id,webViewLink" })}`, {
        method: "POST",
        headers: { ...auth, "Content-Type": `multipart/related; boundary=${limite}` },
        body: cuerpo
      });
      await pedirJson(`${API_DRIVE}/files/${archivo.id}/permissions`, {
        method: "POST",
        headers: { ...auth, "Content-Type": "application/json" },
        body: JSON.stringify({ role: "reader", type: "anyone" })
      });
      return { driveId: archivo.id, enlace: archivo.webViewLink ?? `https://drive.google.com/file/d/${archivo.id}/view` };
    } catch (error) {
      if (error.esperado) throw error;
      throw errorHttp(502, "DRIVE_UPLOAD_FAILED", "No se pudo guardar el archivo en tu Google Drive. Probá de nuevo.");
    }
  },

  /* Al quitar un adjunto no publicado: se intenta borrar del Drive, sin trabar si falla. */
  async quitar(email, driveId) {
    try {
      const config = exigirConfiguracion();
      const { token } = await tokenDeAcceso(email, config);
      await globalThis.fetch(`${API_DRIVE}/files/${encodeURIComponent(driveId)}`, { method: "DELETE", headers: { Authorization: `Bearer ${token}` } });
    } catch {
      /* El archivo queda en el Drive del docente; no es un error para el aula. */
    }
  }
};

async function carpetaDe(cuenta, auth) {
  if (cuenta.carpetaId) {
    try {
      const carpeta = await pedirJson(`${API_DRIVE}/files/${encodeURIComponent(cuenta.carpetaId)}?fields=id,trashed`, { headers: auth });
      if (!carpeta.trashed) return carpeta.id;
    } catch {
      /* Si ya no existe se crea otra. */
    }
  }
  const creada = await pedirJson(`${API_DRIVE}/files?fields=id`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: JSON.stringify({ name: NOMBRE_CARPETA, mimeType: "application/vnd.google-apps.folder" })
  });
  await repositorio.actualizar("cuentasDrive", cuenta.id, { carpetaId: creada.id });
  return creada.id;
}

export default driveService;

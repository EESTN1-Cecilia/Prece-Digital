/* Correos de las cuentas del personal: tienen que ser reales.
   Se aceptan los proveedores conocidos (Gmail, Hotmail, Outlook, Yahoo, iCloud...)
   y los dominios institucionales. Un correo inventado (asd@jijo.jijo) se rechaza.

   La misma regla la usan el Backend (que es el que decide) y el formulario web
   (que avisa antes de enviar). Para sumar otro dominio institucional en el
   servidor sin tocar codigo: variable CORREO_DOMINIOS_EXTRA="dominio1.com,dominio2.org". */

export const DOMINIOS_INSTITUCIONALES = ["prece.digital", "precedigital.com", "abc.gob.ar"];

export const PROVEEDORES_CORREO = [
  "gmail.com",
  "googlemail.com",
  "hotmail.com",
  "hotmail.com.ar",
  "hotmail.es",
  "outlook.com",
  "outlook.com.ar",
  "outlook.es",
  "live.com",
  "live.com.ar",
  "msn.com",
  "yahoo.com",
  "yahoo.com.ar",
  "yahoo.es",
  "ymail.com",
  "icloud.com",
  "me.com",
  "mac.com",
  "protonmail.com",
  "proton.me",
  "aol.com",
  "mail.com",
  "zoho.com",
  "gmx.com"
];

/* Errores de tipeo frecuentes: se sugiere el dominio correcto. */
const TIPEOS = {
  "gmial.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gmai.com": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.com.ar": "gmail.com",
  "hotmial.com": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "hotmail.con": "hotmail.com",
  "hotmai.com": "hotmail.com",
  "outlok.com": "outlook.com",
  "outlook.con": "outlook.com",
  "yaho.com": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "icloud.con": "icloud.com"
};

/* TLD reservados para pruebas (RFC 2606/6761): solo fuera de produccion. */
const DOMINIO_DE_PRUEBA = /\.(local|test|example|invalid|localhost)$/;

const FORMATO = /^[a-z0-9._%+-]+@([a-z0-9-]+\.)+[a-z]{2,}$/;

export const MENSAJE_CORREO_NO_PERMITIDO =
  "Usá un correo real (Gmail, Hotmail, Outlook, Yahoo, iCloud...) o institucional (@prece.digital, @precedigital.com o @abc.gob.ar).";

export function dominiosPermitidos(extras = []) {
  return new Set([...DOMINIOS_INSTITUCIONALES, ...PROVEEDORES_CORREO, ...extras.map((d) => String(d).trim().toLowerCase()).filter(Boolean)]);
}

/**
 * Revisa un correo de cuenta del personal.
 * Devuelve { ok, email (normalizado), mensaje, sugerencia }.
 * `permitirPrueba`: acepta dominios .local/.test (desarrollo y pruebas).
 */
export function revisarCorreo(valor, { permitirPrueba = false, extras = [] } = {}) {
  const email = String(valor ?? "").trim().toLowerCase();
  if (!FORMATO.test(email)) {
    return { ok: false, email, mensaje: "El correo no tiene un formato válido (ej.: nombre@gmail.com).", sugerencia: null };
  }
  const dominio = email.split("@")[1];
  if (dominiosPermitidos(extras).has(dominio)) return { ok: true, email, mensaje: null, sugerencia: null };
  if (permitirPrueba && DOMINIO_DE_PRUEBA.test(dominio)) return { ok: true, email, mensaje: null, sugerencia: null };

  const corregido = TIPEOS[dominio];
  if (corregido) {
    const sugerencia = `${email.split("@")[0]}@${corregido}`;
    return { ok: false, email, mensaje: `¿Quisiste escribir ${sugerencia}? Revisá el dominio del correo.`, sugerencia };
  }
  return { ok: false, email, mensaje: MENSAJE_CORREO_NO_PERMITIDO, sugerencia: null };
}

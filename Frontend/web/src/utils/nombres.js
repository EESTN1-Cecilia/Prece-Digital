/* "APELLIDO, Nombre" como en los documentos oficiales. Si falta el apellido,
   devuelve lo que haya. */
const capitalizar = (texto) =>
  String(texto ?? "")
    .trim()
    .toLowerCase()
    .replace(/(^|[\s'-])(\p{L})/gu, (_, sep, letra) => sep + letra.toUpperCase());

export function apellidoYNombre(apellido, nombre) {
  const ap = String(apellido ?? "").trim();
  const no = capitalizar(nombre);
  if (!ap) return no;
  return no ? `${ap.toUpperCase()}, ${no}` : ap.toUpperCase();
}

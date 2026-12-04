/* Encabezado personalizable de un aula (ícono, portada, nombre, frase y qué datos se muestran).
   Lo comparten el servidor (valida) y la web (muestra): los ids son lo único que se guarda;
   el dibujo de cada ícono y de cada portada vive en la web. */

export const ICONOS_AULA = [
  ["palette", "Arte"], ["libro", "Lengua y lectura"], ["calculadora", "Matemática"], ["ciencia", "Laboratorio"],
  ["laptop", "Computación"], ["musica", "Música"], ["globo", "Geografía"], ["lapiz", "Escritura"],
  ["regla", "Dibujo técnico"], ["atomo", "Física"], ["cpu", "Electrónica"], ["corazon", "Salud"],
  ["pesas", "Educación física"], ["idiomas", "Idiomas"], ["microscopio", "Biología"], ["llave", "Taller"],
  ["camara", "Fotografía"], ["teatro", "Teatro"], ["trofeo", "Deportes"], ["hoja", "Ambiente"],
  ["codigo", "Programación"], ["cerebro", "Psicología"], ["sigma", "Estadística"]
].map(([id, nombre]) => ({ id, nombre }));

export const PORTADAS_AULA = [
  ["prece", "Prece"], ["celeste", "Celeste"], ["marino", "Marino"], ["ondas", "Ondas"], ["puntos", "Puntos"], ["aurora", "Aurora"]
].map(([id, nombre]) => ({ id, nombre }));

export const ICONO_INICIAL = "libro";
export const PORTADA_INICIAL = "prece";
export const MOSTRAR_INICIAL = { docente: true, curso: true, companeros: true, vencimiento: false };
export const MAX_NOMBRE = 120;
export const MAX_FRASE = 160;

export const iconoValido = (id) => ICONOS_AULA.some((i) => i.id === id);
export const portadaValida = (id) => PORTADAS_AULA.some((p) => p.id === id);

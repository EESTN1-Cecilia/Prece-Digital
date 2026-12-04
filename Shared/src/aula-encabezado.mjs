/* Encabezado personalizable de un aula (ícono, portada, nombre, frase y qué datos se muestran).
   Lo comparten el servidor (valida) y la web (muestra): los ids son lo único que se guarda;
   el dibujo de cada ícono y de cada portada vive en la web. */

export const ICONOS_AULA = [
  ["palette", "Arte"], ["libro", "Lengua y lectura"], ["calculadora", "Matemática"], ["ciencia", "Laboratorio"],
  ["laptop", "Computación"], ["musica", "Música"], ["globo", "Geografía"], ["lapiz", "Escritura"],
  ["regla", "Dibujo técnico"], ["atomo", "Física"], ["cpu", "Electrónica"], ["corazon", "Salud"],
  ["pesas", "Educación física"], ["idiomas", "Idiomas"], ["microscopio", "Biología"], ["llave", "Taller"],
  ["camara", "Fotografía"], ["teatro", "Teatro"], ["trofeo", "Deportes"], ["hoja", "Ambiente"],
  ["codigo", "Programación"], ["cerebro", "Psicología"], ["sigma", "Estadística"],
  ["bombilla", "Ideas y proyectos"], ["brujula", "Orientación"], ["edificio", "Construcciones"], ["rayo", "Energía"],
  ["engranaje", "Mecánica"], ["graduacion", "Formación"], ["puzzle", "Lógica"], ["balanza", "Ciudadanía"],
  ["martillo", "Carpintería"], ["cohete", "Tecnología"], ["brote", "Huerta"], ["cine", "Audiovisual"]
].map(([id, nombre]) => ({ id, nombre }));

export const PORTADAS_AULA = [
  ["prece", "Prece"], ["celeste", "Celeste"], ["marino", "Marino"], ["ondas", "Ondas"], ["puntos", "Puntos"], ["aurora", "Aurora"],
  ["cielo", "Cielo"], ["cuadricula", "Cuadrícula"], ["diagonales", "Diagonales"], ["circulos", "Círculos"], ["hexagonos", "Hexágonos"],
  ["noche", "Noche"], ["niebla", "Niebla"], ["rayas", "Rayas"], ["papel", "Papel"], ["olasdobles", "Olas dobles"]
].map(([id, nombre]) => ({ id, nombre }));

export const ICONO_INICIAL = "libro";
export const PORTADA_INICIAL = "prece";
export const MOSTRAR_INICIAL = { docente: true, curso: true, companeros: true, vencimiento: false };
export const MAX_NOMBRE = 120;
export const MAX_FRASE = 160;

export const iconoValido = (id) => ICONOS_AULA.some((i) => i.id === id);
export const portadaValida = (id) => PORTADAS_AULA.some((p) => p.id === id);

/* Imagen propia (portada o icono): el navegador la achica y llega como data URL; se guarda en la tabla del aula. */
export const MAX_IMAGEN_CARACTERES = 360000;
const FORMATO_IMAGEN = /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
export const imagenValida = (valor) => typeof valor === "string" && valor.length <= MAX_IMAGEN_CARACTERES && FORMATO_IMAGEN.test(valor);

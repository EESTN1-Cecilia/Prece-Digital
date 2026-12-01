/* Datos del sector "Talleres de cada curso" del Resumen de Jefatura:
   - anillos por curso: sesiones semanales de cada taller y grupos sin cargar;
   - semana de talleres: que taller tiene cada curso, dia por dia.
   Todo sale del cronograma de talleres y de las divisiones de la API. Las
   funciones no dependen de React y se prueban con node --test. */

import { CRONOGRAMA, DIAS_TALLER, gruposDeDivision } from "./talleres-cronograma.js";
import { categoriaDeDivision } from "./jefatura-resumen-datos.js";

const ETIQUETA_CATEGORIA = { basico: "Ciclo Básico", informatica: "Informática", programacion: "Programación" };

/* Un color por taller del anio, siempre en el mismo orden. */
const PALETA = ["#f59e0b", "#10b981", "#8b5cf6", "#3b82f6", "#ec4899", "#14b8a6", "#f97316", "#6366f1"];

function ordenarDivisiones(lista) {
  return [...lista].sort((a, b) => Number(a.division) - Number(b.division) || String(a.division).localeCompare(String(b.division)));
}

/* Cursos de un anio con sus grupos de taller (los mismos que arma Jefatura). */
export function cursosConGrupos(divisiones, anio) {
  const propias = ordenarDivisiones(divisiones.filter((division) => Number(division.anio) === Number(anio)));
  const numeros = propias.map((division) => String(division.division));
  return propias.map((division) => {
    const categoria = categoriaDeDivision(division);
    return {
      clave: `${anio}-${division.division}`,
      etiqueta: `${anio}° ${division.division}`,
      anio: Number(anio),
      division: String(division.division),
      turno: division.turno ?? null,
      categoria,
      categoriaEtiqueta: ETIQUETA_CATEGORIA[categoria],
      grupos: gruposDeDivision(Number(anio), String(division.division), numeros)
    };
  });
}

/* Talleres que se dictan en un anio, con su color. */
export function talleresDelAnio(anio, cronograma = CRONOGRAMA) {
  const nombres = [...new Set(cronograma.filter((fila) => Number(fila.anio) === Number(anio)).map((fila) => fila.taller))].sort((a, b) => a.localeCompare(b, "es"));
  return nombres.map((taller, indice) => ({ taller, corto: tallerCorto(taller), color: PALETA[indice % PALETA.length] }));
}

/* Opcion A: por curso, sesiones semanales de cada taller. Si un curso tiene un
   taller en alguno de sus grupos pero no en todos, los que faltan se marcan. */
export function anillosDelAnio(anio, divisiones, cronograma = CRONOGRAMA) {
  const filasAnio = cronograma.filter((fila) => Number(fila.anio) === Number(anio));
  const talleres = talleresDelAnio(anio, cronograma);
  let faltantes = 0;

  const cursos = cursosConGrupos(divisiones, anio).map((curso) => {
    const propias = filasAnio.filter((fila) => curso.grupos.includes(fila.grupo));
    const porTaller = talleres
      .map(({ taller, corto, color }) => {
        const delTaller = propias.filter((fila) => fila.taller === taller);
        const presentes = [...new Set(delTaller.map((fila) => fila.grupo))];
        const faltan = presentes.length > 0 ? curso.grupos.filter((grupo) => !presentes.includes(grupo)) : [];
        faltantes += faltan.length;
        return { taller, corto, color, sesiones: delTaller.length, presentes, faltan };
      })
      .filter((item) => item.sesiones > 0);
    return { ...curso, total: propias.length, talleres: porTaller };
  });

  return { anio: Number(anio), talleres, cursos, faltantes };
}

/* Opcion B: por curso y por dia, los bloques de taller (grupo y horario). */
export function semanaDelAnio(anio, divisiones, cronograma = CRONOGRAMA) {
  const filasAnio = cronograma.filter((fila) => Number(fila.anio) === Number(anio));
  const colores = new Map(talleresDelAnio(anio, cronograma).map((item) => [item.taller, item]));
  const cursos = cursosConGrupos(divisiones, anio).map((curso) => {
    const dias = DIAS_TALLER.map((dia) => ({
      dia,
      bloques: filasAnio
        .filter((fila) => fila.dia === dia && curso.grupos.includes(fila.grupo))
        .sort((a, b) => (a.franja ?? 0) - (b.franja ?? 0) || String(a.horario).localeCompare(String(b.horario)) || a.grupo.localeCompare(b.grupo))
        .map((fila) => ({
          taller: fila.taller,
          corto: colores.get(fila.taller)?.corto ?? tallerCorto(fila.taller),
          color: colores.get(fila.taller)?.color ?? PALETA[0],
          grupo: fila.grupo,
          horario: fila.horario,
          aula: fila.aula ?? null
        }))
    }));
    return { ...curso, dias };
  });
  return { anio: Number(anio), cursos };
}

/* Nombre corto: "Laboratorio de Sistemas Operativos" -> "Sist. Operativos". */
export function tallerCorto(nombre) {
  return String(nombre)
    .replace(/^Laboratorio de /, "")
    .replace("Sistemas Operativos", "Sist. Operativos")
    .replace("Desarrollo de Aplicaciones Web Dinámicas", "Apl. Web Dinámicas")
    .replace("Aplicaciones Web Estáticas", "Apl. Web Estáticas")
    .replace("Diseño de Base de Datos", "Base de Datos");
}

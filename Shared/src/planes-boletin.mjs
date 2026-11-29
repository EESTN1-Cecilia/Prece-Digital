/* Plan de materias por año y orientación (Matriz.xlsx y resoluciones PBA).

   Unica definicion del proyecto: la usan el frontend (planilla de
   calificaciones, boletin oficial y RITE) y el backend (datos de desarrollo de
   los alumnos). */

export const PLANES_BOLETIN = {
  1: {
    nombreAnio: "1° Año",
    ciclo: "Ciclo Básico",
    formacionGeneral: [
      "CIENCIAS NATURALES",
      "CIENCIAS SOCIALES",
      "EDUCACIÓN ARTÍSTICA",
      "EDUCACIÓN FÍSICA",
      "INGLÉS",
      "MATEMÁTICA",
      "PRÁCTICAS DEL LENGUAJE",
      "CONSTRUCCIÓN CIUDADANA"
    ],
    /* Talleres del ciclo basico: en el libro matriz se informan juntos como "TALLER". */
    tcoEspecifica: ["LENGUAJES TECNOLÓGICOS 1", "PROCEDIMIENTOS TÉCNICOS 1", "SISTEMAS TECNOLÓGICOS 1"]
  },
  2: {
    nombreAnio: "2° Año",
    ciclo: "Ciclo Básico",
    formacionGeneral: [
      "BIOLOGÍA",
      "CONSTRUCCIÓN DE CIUDADANÍA",
      "EDUCACIÓN ARTÍSTICA",
      "EDUCACIÓN FÍSICA",
      "FÍSICO QUÍMICA",
      "GEOGRAFÍA",
      "HISTORIA",
      "INGLÉS",
      "MATEMÁTICA",
      "PRÁCTICAS DEL LENGUAJE"
    ],
    tcoEspecifica: ["LENGUAJES TECNOLÓGICOS 2", "PROCEDIMIENTOS TÉCNICOS 2", "SISTEMAS TECNOLÓGICOS 2"]
  },
  3: {
    nombreAnio: "3° Año",
    ciclo: "Ciclo Básico",
    formacionGeneral: [
      "BIOLOGÍA",
      "CONSTRUCCIÓN DE CIUDADANÍA",
      "EDUCACIÓN ARTÍSTICA",
      "EDUCACIÓN FÍSICA",
      "FÍSICO QUÍMICA",
      "GEOGRAFÍA",
      "HISTORIA",
      "INGLÉS",
      "MATEMÁTICA",
      "PRÁCTICAS DEL LENGUAJE"
    ],
    tcoEspecifica: ["LENGUAJES TECNOLÓGICOS 3", "PROCEDIMIENTOS TÉCNICOS 3", "SISTEMAS TECNOLÓGICOS 3"]
  },
  4: {
    nombreAnio: "4° Año",
    ciclo: "Ciclo Superior",
    formacionGeneral: [
      "LITERATURA",
      "INGLÉS",
      "EDUCACIÓN FÍSICA",
      "SALUD Y ADOLESCENCIA",
      "HISTORIA",
      "GEOGRAFÍA",
      "MATEMÁTICA CICLO SUPERIOR",
      "FÍSICA",
      "QUÍMICA"
    ],
    orientaciones: {
      programacion: [
        "TECNOLOGÍAS ELECTRÓNICAS",
        "LABORATORIO DE PROGRAMACIÓN",
        "LABORATORIO DE HARDWARE",
        "LABORATORIO DE SISTEMAS OPERATIVOS",
        "LABORATORIO DE APLICACIONES"
      ],
      informatica: [
        "TECNOLOGÍAS ELECTRÓNICAS",
        "LABORATORIO DE PROGRAMACIÓN",
        "LABORATORIO DE HARDWARE",
        "LABORATORIO DE SISTEMAS OPERATIVOS",
        "LABORATORIO DE APLICACIONES"
      ]
    }
  },
  /* Los laboratorios (talleres) del ciclo superior: en 4° van con el nombre
     comun, en 5° con II al final y en 6° con III. En el libro matriz van sin numero. */
  5: {
    nombreAnio: "5° Año",
    ciclo: "Ciclo Superior",
    formacionGeneral: [
      "LITERATURA",
      "INGLÉS",
      "EDUCACIÓN FÍSICA",
      "POLÍTICA Y CIUDADANÍA",
      "HISTORIA",
      "GEOGRAFÍA",
      "ANÁLISIS MATEMÁTICO"
    ],
    orientaciones: {
      programacion: [
        "SISTEMAS DIGITALES",
        "BASES DE DATOS",
        "MODELOS Y SISTEMAS",
        "LABORATORIO DE PROGRAMACIÓN II",
        "LABORATORIO DE REDES INFORMÁTICAS II",
        "LABORATORIO DE DISEÑO WEB II",
        "LABORATORIO DE DISEÑO DE BASES DE DATOS II"
      ],
      informatica: [
        "SISTEMAS DIGITALES",
        "TELEINFORMÁTICA",
        "LABORATORIO DE PROGRAMACIÓN II",
        "LABORATORIO DE HARDWARE II",
        "LABORATORIO DE SISTEMAS OPERATIVOS II",
        "LABORATORIO DE APLICACIONES II"
      ]
    }
  },
  6: {
    nombreAnio: "6° Año",
    ciclo: "Ciclo Superior",
    formacionGeneral: ["LITERATURA", "INGLÉS", "EDUCACIÓN FÍSICA", "FILOSOFÍA", "ARTE", "DERECHOS DEL TRABAJO"],
    orientaciones: {
      programacion: [
        "MATEMÁTICA DISCRETA",
        "SISTEMAS DIGITALES",
        "SISTEMAS DE GESTIÓN Y AUTOGESTIÓN",
        "SEGURIDAD INFORMÁTICA",
        "LABORATORIO DE PROGRAMACIÓN III",
        "LABORATORIO DE PROCESOS INDUSTRIALES III",
        "DESARROLLO DE APLICACIONES WEB ESTÁTICAS",
        "DESARROLLO DE APLICACIONES WEB DINÁMICAS"
      ],
      informatica: [
        "MATEMÁTICA APLICADA",
        "SISTEMAS DIGITALES",
        "INVESTIGACIÓN OPERATIVA",
        "SEGURIDAD INFORMÁTICA",
        "LABORATORIO DE PROGRAMACIÓN III",
        "LABORATORIO DE HARDWARE III",
        "LABORATORIO DE SISTEMAS OPERATIVOS III",
        "LABORATORIO DE APLICACIONES III"
      ]
    }
  },
  7: {
    nombreAnio: "7° Año",
    ciclo: "Ciclo Superior",
    formacionGeneral: ["EMPRENDIMIENTOS PRODUCTIVOS Y DESARROLLO LOCAL", "EVALUACIÓN DE PROYECTOS", "MODELOS Y SISTEMAS"],
    orientaciones: {
      programacion: [
        "PRÁCTICAS PROFESIONALIZANTES DEL SECTOR INFORMÁTICA",
        "ORGANIZACIÓN Y MÉTODOS",
        "PROYECTO, DISEÑO E IMPLEMENTACIÓN DE SISTEMAS COMPUTACIONALES",
        "PROYECTO DE DESARROLLO DE SOFTWARE PARA PLATAFORMAS MÓVILES",
        "PROYECTOS DE IMPLEMENTACIÓN DE SITIOS WEB DINÁMICOS"
      ],
      informatica: [
        "PRÁCTICAS PROFESIONALIZANTES DEL SECTOR INFORMÁTICA",
        "BASES DE DATOS",
        "PROYECTO, DISEÑO E IMPLEMENTACIÓN DE SISTEMAS COMPUTACIONALES",
        "INSTALACIÓN, MANTENIMIENTO Y REPARACIÓN DE SISTEMAS COMPUTACIONALES",
        "INSTALACIÓN, MANTENIMIENTO Y REPARACIÓN DE REDES INFORMÁTICAS"
      ]
    }
  }
};

/* Clave para comparar nombres de materia escritos de distintas formas: sin tildes
   ni mayusculas, sin el numero del año ("LENGUAJES TECNOLÓGICOS 1" o "... II" =
   "LENGUAJES TECNOLOGICOS", el año ya lo da el boletin) y con los nombres viejos
   corregidos (MATEMATICAS, CONSTRUCCION CUIDADANA, LENGUAJE TECNOLOGICOS). */
export function claveMateria(nombre) {
  return String(nombre ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toUpperCase()
    .replace(/\b(CICLO SUPERIOR|I|II|III|IV|V|VI|VII|[1-7])\b/g, "")
    .replace(/\bMATEMATICAS\b/g, "MATEMATICA")
    .replace(/\bCUIDADANA\b/g, "CIUDADANA")
    .replace(/\bLENGUAJE TECNOLOGICOS\b/g, "LENGUAJES TECNOLOGICOS")
    .replace(/[^A-Z0-9]+/g, " ")
    .trim();
}

/* Materias del plan de un año (todas las orientaciones), sin repetir. Sirve para
   sugerir nombres al cargar catedras. */
export function materiasDelPlan(anio) {
  const plan = PLANES_BOLETIN[anio];
  if (!plan) return [];
  return [...new Set([...(plan.formacionGeneral ?? []), ...(plan.tcoEspecifica ?? []), ...Object.values(plan.orientaciones ?? {}).flat()])];
}

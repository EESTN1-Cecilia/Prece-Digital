import React from "react";
import {
  LuAtom, LuBookOpen, LuBrain, LuCalculator, LuCamera, LuCode, LuCpu, LuDumbbell, LuFlaskConical, LuGlobe, LuHeart, LuLanguages,
  LuLaptop, LuLeaf, LuMicroscope, LuMusic, LuPalette, LuPencil, LuRuler, LuSigma, LuTheater, LuTrophy, LuWrench
} from "react-icons/lu";

/* Íconos de las aulas (React Icons, set Lucide). Los ids son los de Shared/src/aula-encabezado.mjs:
   el servidor solo guarda el id y acá se elige el dibujo. */
const DIBUJOS = {
  palette: LuPalette, libro: LuBookOpen, calculadora: LuCalculator, ciencia: LuFlaskConical, laptop: LuLaptop, musica: LuMusic,
  globo: LuGlobe, lapiz: LuPencil, regla: LuRuler, atomo: LuAtom, cpu: LuCpu, corazon: LuHeart, pesas: LuDumbbell, idiomas: LuLanguages,
  microscopio: LuMicroscope, llave: LuWrench, camara: LuCamera, teatro: LuTheater, trofeo: LuTrophy, hoja: LuLeaf, codigo: LuCode,
  cerebro: LuBrain, sigma: LuSigma
};

export function IconoAula({ id, tamano = 24, className = "" }) {
  const Dibujo = DIBUJOS[id] ?? LuBookOpen;
  return React.createElement(Dibujo, { size: tamano, className, "aria-hidden": "true" });
}

/* Lista para el selector: mismos ids que Shared/src/aula-encabezado.mjs. */
export { ICONOS_AULA } from "../../../../../Shared/src/aula-encabezado.mjs";

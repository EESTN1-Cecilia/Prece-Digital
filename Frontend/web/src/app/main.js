import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { h, SiteLayout } from "../layouts/site-layout.js";
import { CargandoPantalla, ErrorGlobal } from "../components/ui/index.js";
import { PaginaNoEncontrada } from "./pagina-no-encontrada.js";
import { AccesoDenegado } from "./acceso-denegado.js";
import { ACCESO, decidirAcceso, resolverRuta } from "./navegacion.js";
import { RUTAS, RUTA_INICIO_ALUMNO, RUTA_LOGIN, esRutaPortalAlumno } from "./rutas.js";
import { ProveedorEstado, useCarga, useErrorGlobal, useSesion } from "../estado/index.js";

/* Ruta actual sin la query (#/alumnos?curso=1 -> #/alumnos). */
function rutaActual() {
  const hash = window.location.hash || "#/inicio";
  return hash.split("?")[0];
}

/* Cambia de pantalla sin dejar la anterior en el historial. Se usa para las
   redirecciones automaticas (login, portal del alumno): asi el boton "atras"
   del navegador no vuelve al formulario de ingreso ni queda rebotando. */
function reemplazarRuta(hash) {
  if (window.location.hash !== hash) window.location.replace(hash);
}

/* Guardia de navegacion.

   Toda pantalla pasa por aca antes de dibujarse, venga de un enlace interno o
   de una direccion escrita a mano. Es control de navegacion y experiencia de
   uso: la autorizacion real de cada operacion la sigue haciendo el backend. */
function Guardia({ ruta }) {
  const sesion = useSesion();
  const resultado = resolverRuta(ruta, RUTAS);
  const decision = decidirAcceso(resultado, sesion);
  const esAlumno = sesion.autenticado && (sesion.roles ?? []).some((rol) => (rol?.id ?? rol) === "alumno");
  /* Una cuenta de alumno solo usa su portal: cualquier otra pantalla interna
     (inicio, notificaciones, perfil del personal) la devuelve al portal. */
  const fueraDelPortal = esAlumno && !esRutaPortalAlumno(ruta) && !resultado?.ruta?.publica;
  /* Con sesion abierta, el login no tiene sentido (p. ej. al volver atras con el
     navegador): se lleva a la persona a su inicio en vez de mostrar el formulario. */
  const loginConSesion = sesion.autenticado && ruta === RUTA_LOGIN;

  /* La redireccion se hace en un efecto y no durante el render: cambiar el hash
     mientras React dibuja deja la pantalla y la direccion desincronizadas. */
  useEffect(() => {
    if (loginConSesion) {
      reemplazarRuta(esAlumno ? RUTA_INICIO_ALUMNO : "#/inicio");
    } else if (decision.tipo === ACCESO.login) {
      reemplazarRuta(RUTA_LOGIN);
    } else if (fueraDelPortal) {
      reemplazarRuta(RUTA_INICIO_ALUMNO);
    }
  }, [decision.tipo, ruta, fueraDelPortal, loginConSesion, esAlumno]);

  if (loginConSesion) {
    return h(CargandoPantalla, { texto: "Volviendo a tu inicio..." });
  }

  if (fueraDelPortal) {
    return h(CargandoPantalla, { texto: "Abriendo tu portal..." });
  }

  switch (decision.tipo) {
    case ACCESO.esperar:
    case ACCESO.login:
      return h(CargandoPantalla, { texto: "Verificando tu acceso..." });

    case ACCESO.denegado:
      return h(AccesoDenegado, { titulo: resultado.ruta.titulo, permiso: decision.permiso });

    case ACCESO.noEncontrada:
      return h(PaginaNoEncontrada);

    default: {
      const { ruta: definicion, parametros } = resultado;
      /* `ruta.parametros` se mantiene por compatibilidad con las vistas de alumnos. */
      return h(definicion.vista, { ...definicion.propiedades, ...parametros, ruta: { parametros } });
    }
  }
}

function App() {
  const [ruta, setRuta] = useState(rutaActual);
  const { error: errorGlobal, limpiar } = useErrorGlobal();
  const { inicializando } = useCarga();

  useEffect(() => {
    /* Cubre tambien los botones de atras y adelante del navegador. */
    const alCambiar = () => {
      setRuta(rutaActual());
      window.scrollTo(0, 0);
    };

    window.addEventListener("hashchange", alCambiar);
    return () => window.removeEventListener("hashchange", alCambiar);
  }, []);

  return h(
    SiteLayout,
    { ruta },
    errorGlobal ? h(ErrorGlobal, { error: errorGlobal, onCerrar: limpiar }) : null,
    inicializando ? h(CargandoPantalla, { texto: "Iniciando Prece Digital..." }) : h(Guardia, { ruta })
  );
}

createRoot(document.querySelector("#root")).render(h(ProveedorEstado, null, h(App)));

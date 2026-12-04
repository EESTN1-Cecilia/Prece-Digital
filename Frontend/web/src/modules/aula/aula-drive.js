import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { h } from "../../layouts/site-layout.js";
import { useUsuarioActual } from "../../estado/index.js";
import { LoadingState, ErrorState } from "../../components/common/state-handlers.js";
import { Boton as BotonBase, Modal } from "../../components/ui/index.js";
import { AulaService } from "./aula-service.js";
import { Aviso, Boton, Chip, mensajeDeError } from "./aula-componentes.js";
import { iniciales, resultadoEnUrl, textoDeMotivo } from "./aula-datos.js";

/* Aula Prece · conexion con el Google Drive del docente.
   Antes de entrar al aula, el docente autoriza a Prece a guardar sus adjuntos en
   una carpeta «Prece Digital» de SU Drive (permiso drive.file: solo lo que crea Prece).
   Tiene que ser la cuenta del mismo correo con el que entra a Prece. */

const ContextoDrive = createContext(null);
export const useDrive = () => useContext(ContextoDrive);

function PantallaConectar({ correo, configurado, resultado, onError }) {
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState(null);

  const continuar = async () => {
    setEnviando(true);
    setError(null);
    try {
      const { url } = await AulaService.driveConectar();
      window.location.assign(url);
    } catch (err) {
      setError(mensajeDeError(err));
      setEnviando(false);
      onError?.(err);
    }
  };

  const falla = resultado && !resultado.ok ? textoDeMotivo(resultado.motivo) : null;

  return h(
    "div",
    { className: "ap-pagina ap-pagina--inicio ap-drive" },
    h(
      "section",
      { className: "ap-hoja" },
      h("p", { className: "ap-ceja" }, "Aula Prece · Antes de entrar"),
      h("h1", null, "Conectá tu Google Drive"),
      h("p", { className: "ap-sub" }, "Los archivos que adjuntes en tus aulas (guías, fotos, planillas) se guardan en ", h("b", null, "tu Drive"), ", en una carpeta «Prece Digital». Así no dependen del espacio del servidor de la escuela."),
      h(
        "div",
        { className: "ap-drive__cuenta" },
        h("span", { className: "ap-drive__avatar", "aria-hidden": "true" }, iniciales(correo)),
        h("div", null, h("b", null, correo || "Tu cuenta de Prece"), h("span", null, "Tenés que elegir esta misma cuenta en la ventana de Google."))
      ),
      h(
        "div",
        { className: "ap-drive__permisos" },
        h(
          "div",
          { className: "ap-drive__caja ap-drive__caja--si" },
          h("strong", null, "✓ Prece Digital podrá"),
          h("ul", null, h("li", null, "Crear la carpeta «Prece Digital» en tu Drive"), h("li", null, "Subir ahí los archivos que adjuntes desde el aula"), h("li", null, "Abrir solo esos archivos, para mostrarlos a tus alumnos"))
        ),
        h(
          "div",
          { className: "ap-drive__caja ap-drive__caja--no" },
          h("strong", null, "✕ Prece Digital no podrá"),
          h("ul", null, h("li", null, "Ver el resto de tus archivos de Drive"), h("li", null, "Leer tu correo ni tus contactos"), h("li", null, "Tocar nada que no haya creado desde el aula"))
        )
      ),
      !configurado ? h(Aviso, null, "La conexión con Google Drive todavía no está configurada en el servidor. Avisale a quien administra Prece.") : null,
      falla ? h(Aviso, null, falla) : null,
      h(Aviso, null, error),
      h("div", { className: "ap-fila ap-drive__acciones" }, h(Boton, { tono: "primario", onClick: continuar, disabled: enviando || !configurado }, enviando ? "Abriendo Google…" : "Continuar con Google")),
      h("p", { className: "ap-nota" }, "Se hace una sola vez. Podés desconectarlo cuando quieras desde Mis aulas o desde la configuración de tu cuenta de Google. Los archivos quedan visibles para quien tenga el enlace, para que tus alumnos los abran.")
    ),
    h(
      "aside",
      { className: "ap-hoja" },
      h("p", { className: "ap-tit-sec" }, "Cómo sigue"),
      h(
        "ol",
        { className: "ap-drive__pasos" },
        h("li", null, "Se abre la ventana de Google y elegís tu cuenta del abc."),
        h("li", null, "Google te muestra el permiso y tocás «Permitir»."),
        h("li", null, "Volvés a Prece y entrás directo a tus aulas.")
      )
    )
  );
}

/* Envuelve una vista de Aula Prece: sin Drive conectado muestra la pantalla de conexion
   y, una vez conectado, deja pasar. Comparte con las vistas el estado y «Desconectar». */
export function conDrive(Vista) {
  function VistaConDrive(props) {
    const usuario = useUsuarioActual();
    const [estado, setEstado] = useState(null);
    const [error, setError] = useState(null);
    const [resultado] = useState(() => resultadoEnUrl());

    const cargar = useCallback(async () => {
      setError(null);
      try {
        setEstado(await AulaService.driveEstado());
      } catch (err) {
        setError(mensajeDeError(err));
      }
    }, []);

    useEffect(() => {
      cargar();
    }, [cargar]);

    const desconectar = useCallback(async () => {
      await AulaService.driveDesconectar();
      setEstado((e) => ({ ...e, conectado: false, googleEmail: null }));
    }, []);

    if (error) return h("div", { className: "ap-pagina" }, h(ErrorState, { mensaje: error, onRetry: cargar }));
    if (!estado) return h("div", { className: "ap-pagina" }, h(LoadingState, { mensaje: "Revisando tu Google Drive…" }));
    if (!estado.conectado) return h(PantallaConectar, { correo: usuario?.email, configurado: estado.configurado, resultado });
    return h(ContextoDrive.Provider, { value: { estado, desconectar, resultado } }, h(Vista, props));
  }
  VistaConDrive.displayName = `conDrive(${Vista.displayName ?? Vista.name ?? "Vista"})`;
  return VistaConDrive;
}

/* Tarjeta de Mis aulas: estado de la conexion y boton para desconectar. Antes de desconectar
   avisa que sin Drive no se pueden subir adjuntos. */
export function TarjetaDrive() {
  const drive = useDrive();
  const [confirmando, setConfirmando] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState(null);
  if (!drive) return null;

  const desconectar = async () => {
    setTrabajando(true);
    setError(null);
    try {
      await drive.desconectar();
    } catch (err) {
      setError(mensajeDeError(err));
      setTrabajando(false);
      setConfirmando(false);
    }
  };

  return h(
    "div",
    { className: "ap-drive__tarjeta" },
    h("p", { className: "ap-tit-sec" }, "Tu Google Drive"),
    h("div", { className: "ap-entre" }, h(Chip, { tono: "ok" }, "● Drive conectado"), h("button", { type: "button", className: "ap-drive__soltar", onClick: () => setConfirmando(true), disabled: trabajando }, trabajando ? "Desconectando…" : "Desconectar")),
    h("p", { className: "ap-mut" }, `${drive.estado.googleEmail} · carpeta «Prece Digital»`),
    drive.resultado?.ok ? h(Aviso, { tono: "ok" }, "Listo: tu Drive quedó conectado.") : null,
    h(Aviso, null, error),
    h(
      Modal,
      {
        abierto: confirmando,
        titulo: "¿Desconectar tu Google Drive?",
        tamano: "medio",
        onCerrar: () => !trabajando && setConfirmando(false),
        acciones: h("div", { className: "ap-drive__acciones-dialogo" }, h(BotonBase, { variante: "contorno", onClick: () => setConfirmando(false), disabled: trabajando }, "Cancelar"), h(BotonBase, { onClick: desconectar, disabled: trabajando }, trabajando ? "Desconectando…" : "Sí, desconectar"))
      },
      h("p", null, "Se desconecta ", h("b", null, drive.estado.googleEmail), " de Aula Prece."),
      h("div", { className: "ap-drive__aviso" }, h("p", null, h("b", null, "Vas a perder la posibilidad de subir archivos adjuntos"), " al muro, a los trabajos y a las evaluaciones hasta que lo vuelvas a conectar. Mientras tanto no vas a poder entrar a tus aulas: se te va a pedir conectar de nuevo.")),
      h("ul", { className: "ap-drive__aviso-lista" }, h("li", null, "Los archivos que ya subiste siguen en tu Drive y tus alumnos pueden abrirlos."), h("li", null, "Podés volver a conectarlo cuando quieras."))
    )
  );
}

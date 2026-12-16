import React from "react";
import LoaderEspera from "../components/loader-espera";

export default function Loading() {
  return (
    <main
      style={{
        minHeight: "60vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "32px 18px",
      }}
    >
      <LoaderEspera texto="Cargando Servicios Sociales..." />
    </main>
  );
}

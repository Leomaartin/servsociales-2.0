/*
 * From Uiverse.io by lesimpleliott - https://uiverse.io/lesimpleliott/purple-dragon-56
 * MIT License, Copyright (c) lesimpleliott (eLeGarage)
 */
"use client";

import React from "react";

interface LoaderEsperaProps {
  texto?: string;
  compacto?: boolean;
}

export default function LoaderEspera({ texto = "Cargando...", compacto = false }: LoaderEsperaProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        padding: compacto ? "24px 16px" : "48px 20px",
        gap: compacto ? 12 : 16,
      }}
    >
      <div
        className="cez-loader"
        style={compacto ? { transform: "scale(0.76)", transformOrigin: "center" } : undefined}
      >
        <div className="cez-loader__balls">
          <div className="cez-loader__balls__group">
            <div className="cez-loader__ball cez-loader__item1" />
            <div className="cez-loader__ball cez-loader__item1" />
            <div className="cez-loader__ball cez-loader__item1" />
          </div>
          <div className="cez-loader__balls__group">
            <div className="cez-loader__ball cez-loader__item2" />
            <div className="cez-loader__ball cez-loader__item2" />
            <div className="cez-loader__ball cez-loader__item2" />
          </div>
          <div className="cez-loader__balls__group">
            <div className="cez-loader__ball cez-loader__item3" />
            <div className="cez-loader__ball cez-loader__item3" />
            <div className="cez-loader__ball cez-loader__item3" />
          </div>
        </div>
      </div>

      {texto && (
        <p
          style={{
            margin: 0,
            fontSize: compacto ? 13.5 : 15,
            fontWeight: 700,
            color: "#166534",
            textAlign: "center",
          }}
        >
          {texto}
        </p>
      )}
    </div>
  );
}

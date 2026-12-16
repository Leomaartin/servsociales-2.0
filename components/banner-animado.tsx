"use client";

import React from "react";
import ExpandableGallery, { type GalleryImageItem } from "./ui/gallery-animation";

const BANNER_IMAGES: GalleryImageItem[] = [
  {
    src: "/banner-1.jpg",
    alt: "Servicios Sociales Cooperativa Eléctrica de Zárate — Imagen 1",
    pos: "center 45%",
    fit: "cover",
  },
  {
    src: "/banner-2.jpg",
    alt: "Servicios Sociales Cooperativa Eléctrica de Zárate — Imagen 2",
    pos: "center center",
    fit: "contain",
    bg: "#ffffff",
  },
  {
    src: "/banner-3.jpg",
    alt: "Servicios Sociales Cooperativa Eléctrica de Zárate — Imagen 3",
    pos: "center 55%",
    fit: "cover",
  },
];

interface BannerAnimadoProps {
  tituloOverlay?: string;
}

export default function BannerAnimado({ tituloOverlay: _tituloOverlay }: BannerAnimadoProps = {}) {
  return (
    <div
      style={{
        width: "100%",
        maxWidth: 1240,
        margin: "0 auto 30px",
      }}
    >
      <ExpandableGallery images={BANNER_IMAGES} />
    </div>
  );
}

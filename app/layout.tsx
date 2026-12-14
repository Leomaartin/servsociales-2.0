import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import Navbar from "../components/navbar";
import Footer from "../components/footer";
import NotificacionesGlobales from "../components/notificaciones-globales";
import PwaInstall from "../components/pwa-install";
import ScrollAnimations from "../components/scroll-animations";

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const viewport: Viewport = {
  themeColor: "#184e2c",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export const metadata: Metadata = {
  title: "Servicios Sociales — Cooperativa",
  description: "Sistema de gestión de viajes y traslados",
  applicationName: "CEZ Sociales",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    title: "CEZ Sociales",
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es">
      <body
        className={jakarta.className}
        style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Navbar />
        <NotificacionesGlobales />
        <PwaInstall />
        <ScrollAnimations />
        <div style={{ flex: 1, width: "100%" }}>{children}</div>
        <Footer />
      </body>
    </html>
  );
}

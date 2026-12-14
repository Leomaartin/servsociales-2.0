"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function SuperadminRedirectPage() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/monitoreo");
  }, [router]);

  return (
    <div style={{ maxWidth: 500, margin: "80px auto", padding: "0 20px", textAlign: "center" }}>
      <div
        style={{
          width: 38,
          height: 38,
          border: "3px solid #e9d5ff",
          borderTopColor: "#9333ea",
          borderRadius: "50%",
          animation: "spin 0.8s linear infinite",
          margin: "0 auto 16px",
        }}
      />
      <h2 style={{ fontSize: 18, fontWeight: 800, color: "#0f172a", margin: "0 0 6px" }}>
        Redirigiendo a Monitoreo...
      </h2>
      <p style={{ fontSize: 13.5, color: "#64748b", margin: 0 }}>
        Este módulo ahora cuenta con su sección exclusiva de <strong>Monitoreo y Control</strong> para Superadministradores.
      </p>
    </div>
  );
}

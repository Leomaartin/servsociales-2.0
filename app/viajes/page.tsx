"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function ViajesRedirect() {
  const router = useRouter();

  useEffect(() => {
    router.replace("/traslados");
  }, [router]);

  return null;
}

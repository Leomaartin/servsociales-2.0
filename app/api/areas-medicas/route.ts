import { NextRequest, NextResponse } from "next/server";
import { verificarAccesoEnBD } from "../../../lib/auth-guard";
import { esTipoMedicoValido } from "../../../lib/medicos-service";
import {
  listarAreasMedicas,
  obtenerAreaMedica,
  guardarAreaMedica,
} from "../../../lib/areas-medicas-service";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const tipo = (searchParams.get("tipo") || "").trim();

  if (tipo) {
    if (!esTipoMedicoValido(tipo)) {
      return NextResponse.json({ error: "Especialidad inválida." }, { status: 400 });
    }
    const area = await obtenerAreaMedica(tipo);
    return NextResponse.json(
      { ok: true, area },
      { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
    );
  }

  const areas = await listarAreasMedicas();
  return NextResponse.json(
    { ok: true, areas },
    { headers: { "Cache-Control": "no-store, no-cache, must-revalidate" } }
  );
}

export async function POST(req: NextRequest) {
  const check = await verificarAccesoEnBD(req, "admin");
  if (!check.ok) {
    return NextResponse.json({ error: check.error }, { status: check.status });
  }

  try {
    const body = await req.json();
    const tipo = String(body.tipo || "").trim();
    const direccion = String(body.direccion || "").trim();
    const mapsUrl = String(body.mapsUrl || "").trim();
    const fotos = Array.isArray(body.fotos) ? body.fotos.map(String) : [];

    const res = await guardarAreaMedica({ tipo, direccion, mapsUrl, fotos });
    if (!res.ok) {
      return NextResponse.json(
        { error: res.error || "No se pudo guardar la información del área." },
        { status: 400 }
      );
    }

    return NextResponse.json({ ok: true, area: res.area, areas: res.areas });
  } catch (err: any) {
    return NextResponse.json(
      { error: err?.message || "Error al guardar dirección y fotos del área." },
      { status: 500 }
    );
  }
}

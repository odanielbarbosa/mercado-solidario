import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  createSessionToken,
  formatPhone,
  getSessionVolunteer,
  normalizePhone,
  SESSION_COOKIE_NAME,
} from "@/lib/auth";

export const runtime = "nodejs";

function normalizeNameForMatch(value: string): string {
  return value
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export async function GET() {
  const volunteer = await getSessionVolunteer();
  return NextResponse.json({
    volunteer: volunteer
      ? { ...volunteer, phoneFormatted: formatPhone(volunteer.phone) }
      : null,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rawName = String(body.name || "").trim();
    const cleanPhone = normalizePhone(String(body.phone || ""));

    if (rawName.length < 2) {
      return NextResponse.json(
        { error: "Informe seu primeiro nome (mínimo 2 letras)." },
        { status: 400 }
      );
    }

    if (cleanPhone.length < 10 || cleanPhone.length > 11) {
      return NextResponse.json(
        { error: "Informe o telefone com DDD (10 ou 11 dígitos, ex: 48 99800-3796)." },
        { status: 400 }
      );
    }

    const db = getDb();
    const existing = db
      .prepare("SELECT id, name, phone FROM volunteers WHERE phone = ?")
      .get(cleanPhone) as { id: number; name: string; phone: string } | undefined;

    if (!existing) {
      return NextResponse.json(
        {
          error:
            "Telefone não cadastrado. Peça a um responsável para cadastrar você na aba Usuários.",
        },
        { status: 401 }
      );
    }

    // Match first name (accent and case insensitive)
    const inputFirst = normalizeNameForMatch(rawName).split(/\s+/)[0];
    const savedFirst = normalizeNameForMatch(String(existing.name)).split(/\s+/)[0];
    if (inputFirst !== savedFirst) {
      return NextResponse.json(
        {
          error:
            "Nome não confere com o telefone cadastrado. Verifique o primeiro nome informado.",
        },
        { status: 401 }
      );
    }

    const volunteerId = Number(existing.id);
    db.prepare(
      "UPDATE volunteers SET last_login_at = datetime('now') WHERE id = ?"
    ).run(volunteerId);

    const sessionUser = {
      id: volunteerId,
      name: String(existing.name),
      phone: cleanPhone,
    };

    const token = createSessionToken(sessionUser);
    const response = NextResponse.json({
      volunteer: {
        ...sessionUser,
        phoneFormatted: formatPhone(cleanPhone),
      },
    });

    response.cookies.set(SESSION_COOKIE_NAME, token, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 90,
    });

    return response;
  } catch (err) {
    console.error("Auth error:", err);
    return NextResponse.json(
      { error: "Erro ao realizar acesso." },
      { status: 500 }
    );
  }
}

export async function DELETE() {
  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  return response;
}

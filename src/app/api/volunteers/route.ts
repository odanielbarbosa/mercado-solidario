import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import {
  formatPhone,
  getSessionVolunteer,
  normalizePhone,
} from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const volunteer = await getSessionVolunteer();
  if (!volunteer) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, name, phone, created_at, last_login_at FROM volunteers ORDER BY name ASC"
    )
    .all();

  const users = rows.map((v) => ({
    id: Number(v.id),
    name: String(v.name),
    phone: String(v.phone),
    phoneFormatted: formatPhone(String(v.phone)),
    createdAt: String(v.created_at),
    lastLoginAt: String(v.last_login_at),
  }));

  return NextResponse.json({ users });
}

export async function POST(req: NextRequest) {
  const volunteer = await getSessionVolunteer();
  if (!volunteer) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const id = body.id ? Number(body.id) : null;
    const rawName = String(body.name || "").trim();
    const cleanPhone = normalizePhone(String(body.phone || ""));

    if (rawName.length < 2) {
      return NextResponse.json(
        { error: "Informe o nome do usuário (mínimo 2 letras)." },
        { status: 400 }
      );
    }

    if (cleanPhone.length < 10 || cleanPhone.length > 11) {
      return NextResponse.json(
        { error: "Informe o telefone com DDD (10 ou 11 dígitos, ex: 48 99800-3796)." },
        { status: 400 }
      );
    }

    const formattedName = rawName.charAt(0).toUpperCase() + rawName.slice(1);
    const db = getDb();

    if (id) {
      db.prepare("UPDATE volunteers SET name = ?, phone = ? WHERE id = ?").run(
        formattedName,
        cleanPhone,
        id
      );
      return NextResponse.json({ ok: true, id });
    } else {
      const res = db
        .prepare(
          "INSERT INTO volunteers (name, phone, created_at, last_login_at) VALUES (?, ?, datetime('now'), datetime('now'))"
        )
        .run(formattedName, cleanPhone);
      return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) });
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return NextResponse.json(
        { error: "Já existe um usuário cadastrado com este telefone." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao salvar usuário." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const volunteer = await getSessionVolunteer();
  if (!volunteer) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  const id = Number(req.nextUrl.searchParams.get("id"));
  if (!id) {
    return NextResponse.json({ error: "ID inválido." }, { status: 400 });
  }

  if (id === volunteer.id) {
    return NextResponse.json(
      { error: "Você não pode excluir o usuário que está logado agora." },
      { status: 400 }
    );
  }

  const db = getDb();
  const countRow = db
    .prepare("SELECT COUNT(*) AS c FROM volunteers")
    .get() as { c: number };
  if (Number(countRow.c) <= 1) {
    return NextResponse.json(
      { error: "É necessário manter pelo menos 1 usuário cadastrado." },
      { status: 400 }
    );
  }

  db.prepare("DELETE FROM volunteers WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}

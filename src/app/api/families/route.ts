import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionVolunteer } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT
        f.id,
        f.responsible_name,
        f.phone,
        f.address,
        f.members_count,
        f.priority,
        f.notes,
        f.active,
        f.created_at,
        COALESCE(SUM(d.baskets_count), 0) AS total_baskets,
        MAX(d.donation_date) AS last_donation_date
       FROM families f
       LEFT JOIN donations d ON d.family_id = f.id
       GROUP BY f.id
       ORDER BY f.active DESC, f.responsible_name ASC`
    )
    .all();

  const families = rows.map((r) => ({
    id: Number(r.id),
    responsibleName: String(r.responsible_name),
    phone: String(r.phone || ""),
    address: String(r.address || ""),
    membersCount: Number(r.members_count),
    priority: String(r.priority || "normal"),
    notes: String(r.notes || ""),
    active: Number(r.active) === 1,
    createdAt: String(r.created_at),
    totalBaskets: Number(r.total_baskets || 0),
    lastDonationDate: r.last_donation_date ? String(r.last_donation_date) : null,
  }));

  return NextResponse.json({ families });
}

export async function POST(req: NextRequest) {
  const volunteer = await getSessionVolunteer();
  if (!volunteer) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const id = body.id ? Number(body.id) : null;
    const responsibleName = String(body.responsibleName || "").trim();
    const phone = String(body.phone || "").trim();
    const address = String(body.address || "").trim();
    const membersCount = Math.max(1, Number(body.membersCount || 1));
    const priority = ["alta", "normal", "pontual"].includes(body.priority)
      ? body.priority
      : "normal";
    const notes = String(body.notes || "").trim();
    const active = body.active === false ? 0 : 1;

    if (!responsibleName) {
      return NextResponse.json(
        { error: "Informe o nome do responsável pela família." },
        { status: 400 }
      );
    }

    const db = getDb();
    if (id) {
      db.prepare(
        `UPDATE families
         SET responsible_name = ?, phone = ?, address = ?, members_count = ?, priority = ?, notes = ?, active = ?
         WHERE id = ?`
      ).run(
        responsibleName,
        phone,
        address,
        membersCount,
        priority,
        notes,
        active,
        id
      );
      return NextResponse.json({ ok: true, id });
    } else {
      const res = db
        .prepare(
          `INSERT INTO families (responsible_name, phone, address, members_count, priority, notes, active, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 1, datetime('now'))`
        )
        .run(responsibleName, phone, address, membersCount, priority, notes);
      return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) });
    }
  } catch {
    return NextResponse.json(
      { error: "Erro ao salvar cadastro da família." },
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

  const db = getDb();
  db.prepare("DELETE FROM families WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}

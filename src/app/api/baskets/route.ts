import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import { getSessionVolunteer } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const db = getDb();

  const templates = db
    .prepare(
      "SELECT id, name, description, sort_order FROM basket_templates ORDER BY sort_order ASC, name ASC"
    )
    .all();

  const itemsStmt = db.prepare(
    `SELECT
      bti.id,
      bti.product_id,
      bti.qty,
      p.name AS product_name,
      p.unit,
      p.stock_qty
     FROM basket_template_items bti
     JOIN products p ON p.id = bti.product_id
     WHERE bti.template_id = ? AND p.active = 1
     ORDER BY p.name ASC`
  );

  const baskets = templates.map((t) => {
    const rawItems = itemsStmt.all(Number(t.id));
    const items = rawItems.map((i) => ({
      id: Number(i.id),
      productId: Number(i.product_id),
      productName: String(i.product_name),
      unit: String(i.unit),
      qty: Math.round(Number(i.qty) * 1000) / 1000,
      stockQty: Math.round(Number(i.stock_qty) * 1000) / 1000,
    }));

    const possibleCount =
      items.length > 0
        ? Math.min(
            ...items.map((i) =>
              i.qty > 0 ? Math.floor((i.stockQty + 0.0001) / i.qty) : 0
            )
          )
        : 0;

    const nextTarget = possibleCount + 1;
    const missingForNext = items
      .filter((i) => i.stockQty + 0.0001 < i.qty * nextTarget)
      .map((i) => ({
        productId: i.productId,
        productName: i.productName,
        unit: i.unit,
        missingQty:
          Math.round((i.qty * nextTarget - i.stockQty) * 1000) / 1000,
      }));

    return {
      id: Number(t.id),
      name: String(t.name),
      description: String(t.description || ""),
      sortOrder: Number(t.sort_order || 0),
      possibleCount,
      missingForNext,
      items,
    };
  });

  return NextResponse.json({ baskets });
}

export async function POST(req: NextRequest) {
  const volunteer = await getSessionVolunteer();
  if (!volunteer) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const id = body.id ? Number(body.id) : null;
    const name = String(body.name || "").trim();
    const description = String(body.description || "").trim();
    const rawItems = Array.isArray(body.items) ? body.items : [];

    const validItems = rawItems
      .map((item: { productId?: number; qty?: number }) => ({
        productId: Number(item.productId),
        qty: Math.round(Number(item.qty) * 1000) / 1000,
      }))
      .filter(
        (item: { productId: number; qty: number }) =>
          item.productId > 0 && item.qty > 0
      );

    if (!name) {
      return NextResponse.json(
        { error: "Informe o nome do modelo de cesta (ex.: Cesta Média)." },
        { status: 400 }
      );
    }

    if (validItems.length === 0) {
      return NextResponse.json(
        { error: "Inclua pelo menos 1 alimento na composição desta cesta." },
        { status: 400 }
      );
    }

    const db = getDb();
    const savedId = withTransaction(db, () => {
      let templateId: number;
      if (id) {
        db.prepare(
          "UPDATE basket_templates SET name = ?, description = ? WHERE id = ?"
        ).run(name, description, id);
        db.prepare(
          "DELETE FROM basket_template_items WHERE template_id = ?"
        ).run(id);
        templateId = id;
      } else {
        const maxOrder = db
          .prepare("SELECT COALESCE(MAX(sort_order), 0) AS m FROM basket_templates")
          .get() as { m: number };
        const res = db
          .prepare(
            "INSERT INTO basket_templates (name, description, sort_order) VALUES (?, ?, ?)"
          )
          .run(name, description, Number(maxOrder.m) + 1);
        templateId = Number(res.lastInsertRowid);
      }

      const insertItem = db.prepare(
        "INSERT INTO basket_template_items (template_id, product_id, qty) VALUES (?, ?, ?)"
      );
      for (const item of validItems) {
        insertItem.run(templateId, item.productId, item.qty);
      }

      return templateId;
    });

    return NextResponse.json({ ok: true, id: savedId });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return NextResponse.json(
        { error: "Já existe um modelo de cesta com esse nome." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao salvar modelo de cesta." },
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
  db.prepare("DELETE FROM basket_templates WHERE id = ?").run(id);
  return NextResponse.json({ ok: true });
}

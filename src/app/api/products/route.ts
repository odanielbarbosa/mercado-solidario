import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";
import { getSessionVolunteer } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET() {
  const db = getDb();
  const rows = db
    .prepare(
      "SELECT id, name, unit, default_pack, basket_qty, stock_qty FROM products WHERE active = 1 ORDER BY name ASC"
    )
    .all();

  const products = rows.map((r) => ({
    id: Number(r.id),
    name: String(r.name),
    unit: String(r.unit),
    defaultPack: Number(r.default_pack || 1),
    basketQty: Number(r.basket_qty),
    stockQty: Math.round(Number(r.stock_qty) * 1000) / 1000,
  }));

  const basketItems = products.filter((p) => p.basketQty > 0);
  const possibleBaskets =
    basketItems.length > 0
      ? Math.min(
          ...basketItems.map((p) =>
            Math.floor((p.stockQty + 0.0001) / p.basketQty)
          )
        )
      : 0;

  const nextBasketTarget = possibleBaskets + 1;
  const missingForNextBasket = basketItems
    .filter((p) => p.stockQty + 0.0001 < p.basketQty * nextBasketTarget)
    .map((p) => ({
      id: p.id,
      name: p.name,
      unit: p.unit,
      missingQty:
        Math.round((p.basketQty * nextBasketTarget - p.stockQty) * 1000) / 1000,
    }));

  return NextResponse.json({
    products,
    possibleBaskets,
    missingForNextBasket,
  });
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
    const unit = String(body.unit || "kg").trim() || "kg";
    const defaultPack = Math.max(0.01, Number(body.defaultPack ?? 1));
    const basketQty = Math.max(0, Number(body.basketQty ?? 1));

    if (!name) {
      return NextResponse.json(
        { error: "Informe o nome do produto." },
        { status: 400 }
      );
    }

    const db = getDb();
    if (id) {
      db.prepare(
        "UPDATE products SET name = ?, unit = ?, default_pack = ?, basket_qty = ?, active = 1 WHERE id = ?"
      ).run(name, unit, defaultPack, basketQty, id);
      return NextResponse.json({ ok: true, id });
    } else {
      // Check if an archived product with same name exists
      const archived = db
        .prepare("SELECT id, active FROM products WHERE lower(name) = lower(?)")
        .get(name) as { id: number; active: number } | undefined;

      if (archived && Number(archived.active) === 0) {
        db.prepare(
          "UPDATE products SET name = ?, unit = ?, default_pack = ?, basket_qty = ?, active = 1 WHERE id = ?"
        ).run(name, unit, defaultPack, basketQty, Number(archived.id));
        return NextResponse.json({ ok: true, id: Number(archived.id) });
      }

      const res = db
        .prepare(
          "INSERT INTO products (name, unit, default_pack, basket_qty, stock_qty, active) VALUES (?, ?, ?, ?, 0, 1)"
        )
        .run(name, unit, defaultPack, basketQty);
      return NextResponse.json({ ok: true, id: Number(res.lastInsertRowid) });
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "";
    if (msg.includes("UNIQUE")) {
      return NextResponse.json(
        { error: "Já existe um produto cadastrado com esse nome." },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { error: "Erro ao salvar produto." },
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
  const prod = db
    .prepare("SELECT id, name, stock_qty FROM products WHERE id = ?")
    .get(id) as { id: number; name: string; stock_qty: number } | undefined;

  if (!prod) {
    return NextResponse.json(
      { error: "Produto não encontrado." },
      { status: 404 }
    );
  }

  if (Number(prod.stock_qty) > 0.0001) {
    return NextResponse.json(
      {
        error: `Não é possível excluir "${prod.name}" pois ainda há saldo em estoque.`,
      },
      { status: 400 }
    );
  }

  const usedInEntries = db
    .prepare("SELECT COUNT(*) as c FROM entry_items WHERE product_id = ?")
    .get(id) as { c: number };
  const usedInDonations = db
    .prepare("SELECT COUNT(*) as c FROM donation_items WHERE product_id = ?")
    .get(id) as { c: number };

  if (Number(usedInEntries.c) > 0 || Number(usedInDonations.c) > 0) {
    db.prepare("UPDATE products SET active = 0 WHERE id = ?").run(id);
  } else {
    db.prepare("DELETE FROM products WHERE id = ?").run(id);
  }

  return NextResponse.json({ ok: true });
}

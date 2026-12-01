import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import { getSessionVolunteer } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const db = getDb();
  const year = req.nextUrl.searchParams.get("year");

  const entries = year
    ? db
        .prepare(
          `SELECT id, entry_date, label, notes, volunteer_name, created_at
           FROM entries
           WHERE substr(entry_date, 1, 4) = ?
           ORDER BY entry_date DESC, id DESC`
        )
        .all(year)
    : db
        .prepare(
          `SELECT id, entry_date, label, notes, volunteer_name, created_at
           FROM entries
           ORDER BY entry_date DESC, id DESC
           LIMIT 100`
        )
        .all();

  const itemsStmt = db.prepare(
    `SELECT id, product_id, product_name, unit, packs_count, pack_label, qty
     FROM entry_items
     WHERE entry_id = ?
     ORDER BY product_name ASC, id ASC`
  );

  const result = entries.map((e) => {
    const items = itemsStmt.all(Number(e.id)).map((i) => ({
      id: Number(i.id),
      productId: Number(i.product_id),
      productName: String(i.product_name),
      unit: String(i.unit),
      packsCount: Number(i.packs_count || 1),
      packLabel: String(i.pack_label || ""),
      qty: Math.round(Number(i.qty) * 1000) / 1000,
    }));
    const totalItems = items.reduce(
      (acc, item) => acc + (item.packsCount || 1),
      0
    );
    return {
      id: Number(e.id),
      entryDate: String(e.entry_date),
      label: String(e.label),
      notes: String(e.notes || ""),
      volunteerName: String(e.volunteer_name),
      createdAt: String(e.created_at),
      totalItems,
      items,
    };
  });

  return NextResponse.json({ entries: result });
}

export async function POST(req: NextRequest) {
  const volunteer = await getSessionVolunteer();
  if (!volunteer) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const entryDate = String(body.entryDate || "").trim();
    const label = String(body.label || "Entrada").trim() || "Entrada";
    const notes = String(body.notes || "").trim();
    const rawItems = Array.isArray(body.items) ? body.items : [];

    const validItems = rawItems
      .map(
        (item: {
          productId?: number;
          packsCount?: number;
          packLabel?: string;
          qty?: number;
        }) => ({
          productId: Number(item.productId),
          packsCount: Number(item.packsCount || 1),
          packLabel: String(item.packLabel || "").trim(),
          qty: Math.round(Number(item.qty) * 1000) / 1000,
        })
      )
      .filter(
        (item: { productId: number; packsCount: number; qty: number }) =>
          item.productId > 0 && item.qty > 0 && item.packsCount > 0
      );

    if (!entryDate || !/^\d{4}-\d{2}-\d{2}$/.test(entryDate)) {
      return NextResponse.json(
        { error: "Informe uma data válida para a arrecadação." },
        { status: 400 }
      );
    }

    if (validItems.length === 0) {
      return NextResponse.json(
        { error: "Informe a quantidade de pelo menos um alimento arrecadado." },
        { status: 400 }
      );
    }

    const db = getDb();
    const entryId = withTransaction(db, () => {
      const insertEntry = db
        .prepare(
          `INSERT INTO entries (entry_date, label, notes, volunteer_id, volunteer_name, created_at)
           VALUES (?, ?, ?, ?, ?, datetime('now'))`
        )
        .run(entryDate, label, notes, volunteer.id, volunteer.name);

      const newEntryId = Number(insertEntry.lastInsertRowid);
      const getProduct = db.prepare(
        "SELECT id, name, unit FROM products WHERE id = ?"
      );
      const insertItem = db.prepare(
        `INSERT INTO entry_items (entry_id, product_id, product_name, unit, packs_count, pack_label, qty)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      );
      const addStock = db.prepare(
        "UPDATE products SET stock_qty = ROUND(stock_qty + ?, 3) WHERE id = ?"
      );

      for (const item of validItems) {
        const prod = getProduct.get(item.productId) as
          | { id: number; name: string; unit: string }
          | undefined;
        if (!prod) {
          throw new Error(`Alimento ID ${item.productId} não encontrado.`);
        }
        insertItem.run(
          newEntryId,
          prod.id,
          String(prod.name),
          String(prod.unit),
          item.packsCount,
          item.packLabel,
          item.qty
        );
        addStock.run(item.qty, prod.id);
      }

      return newEntryId;
    });

    return NextResponse.json({ ok: true, id: entryId });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Erro ao registrar entrada.";
    return NextResponse.json({ error: msg }, { status: 400 });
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

  try {
    const db = getDb();
    withTransaction(db, () => {
      const items = db
        .prepare("SELECT product_id, product_name, qty FROM entry_items WHERE entry_id = ?")
        .all(id);

      if (items.length === 0) {
        throw new Error("Registro de entrada não encontrado.");
      }

      const getStock = db.prepare("SELECT stock_qty FROM products WHERE id = ?");
      const subStock = db.prepare(
        "UPDATE products SET stock_qty = ROUND(stock_qty - ?, 3) WHERE id = ?"
      );

      for (const item of items) {
        const prod = getStock.get(Number(item.product_id)) as
          | { stock_qty: number }
          | undefined;
        if (prod && Number(prod.stock_qty) + 0.0001 < Number(item.qty)) {
          throw new Error(
            `Não é possível estornar esta entrada pois parte de "${item.product_name}" já foi doada.`
          );
        }
        subStock.run(Number(item.qty), Number(item.product_id));
      }

      db.prepare("DELETE FROM entry_items WHERE entry_id = ?").run(id);
      db.prepare("DELETE FROM entries WHERE id = ?").run(id);
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Erro ao estornar entrada.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

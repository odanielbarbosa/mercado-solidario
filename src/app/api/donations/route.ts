import { NextRequest, NextResponse } from "next/server";
import { getDb, withTransaction } from "@/lib/db";
import { getSessionVolunteer } from "@/lib/auth";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const db = getDb();
  const year = req.nextUrl.searchParams.get("year");

  const donations = year
    ? db
        .prepare(
          `SELECT id, donation_date, family_id, family_name, basket_name, baskets_count, notes, volunteer_name, created_at
           FROM donations
           WHERE substr(donation_date, 1, 4) = ?
           ORDER BY donation_date DESC, id DESC`
        )
        .all(year)
    : db
        .prepare(
          `SELECT id, donation_date, family_id, family_name, basket_name, baskets_count, notes, volunteer_name, created_at
           FROM donations
           ORDER BY donation_date DESC, id DESC
           LIMIT 100`
        )
        .all();

  const itemsStmt = db.prepare(
    `SELECT id, product_id, product_name, unit, qty
     FROM donation_items
     WHERE donation_id = ?
     ORDER BY product_name ASC`
  );

  const result = donations.map((d) => {
    const items = itemsStmt.all(Number(d.id)).map((i) => ({
      id: Number(i.id),
      productId: Number(i.product_id),
      productName: String(i.product_name),
      unit: String(i.unit),
      qty: Math.round(Number(i.qty) * 1000) / 1000,
    }));
    const totalItems = Math.round(
      items.reduce((acc, item) => acc + item.qty, 0) * 1000
    ) / 1000;
    return {
      id: Number(d.id),
      donationDate: String(d.donation_date),
      familyId: d.family_id ? Number(d.family_id) : null,
      familyName: String(d.family_name),
      basketName: String(d.basket_name || "Cesta Básica"),
      basketsCount: Number(d.baskets_count),
      notes: String(d.notes || ""),
      volunteerName: String(d.volunteer_name),
      createdAt: String(d.created_at),
      totalItems,
      items,
    };
  });

  return NextResponse.json({ donations: result });
}

export async function POST(req: NextRequest) {
  const volunteer = await getSessionVolunteer();
  if (!volunteer) {
    return NextResponse.json({ error: "Não autenticado." }, { status: 401 });
  }

  try {
    const body = await req.json();
    const donationDate = String(body.donationDate || "").trim();
    const familyId = body.familyId ? Number(body.familyId) : null;
    const customFamilyName = String(body.familyName || "").trim();
    const basketName = String(body.basketName || "Cesta Básica").trim() || "Cesta Básica";
    const basketsCount = Math.max(0, Number(body.basketsCount ?? 1));
    const notes = String(body.notes || "").trim();
    const rawItems = Array.isArray(body.items) ? body.items : [];

    const validItems = rawItems
      .map((item: { productId?: number; qty?: number }) => ({
        productId: Number(item.productId),
        qty: Math.round(Number(item.qty) * 1000) / 1000,
      }))
      .filter((item: { productId: number; qty: number }) => item.productId > 0 && item.qty > 0);

    if (!donationDate || !/^\d{4}-\d{2}-\d{2}$/.test(donationDate)) {
      return NextResponse.json(
        { error: "Informe uma data válida para a saída/doação." },
        { status: 400 }
      );
    }

    if (!familyId && !customFamilyName) {
      return NextResponse.json(
        { error: "Selecione a família beneficiada (ou informe o destinatário)." },
        { status: 400 }
      );
    }

    if (validItems.length === 0) {
      return NextResponse.json(
        { error: "Inclua pelo menos um alimento na cesta/doação para dar baixa no estoque." },
        { status: 400 }
      );
    }

    const db = getDb();
    const donationId = withTransaction(db, () => {
      let resolvedFamilyName = customFamilyName;
      if (familyId) {
        const fam = db
          .prepare("SELECT responsible_name FROM families WHERE id = ?")
          .get(familyId) as { responsible_name: string } | undefined;
        if (!fam) {
          throw new Error("Família selecionada não encontrada.");
        }
        resolvedFamilyName = String(fam.responsible_name);
      }

      const getProduct = db.prepare(
        "SELECT id, name, unit, stock_qty FROM products WHERE id = ?"
      );

      for (const item of validItems) {
        const prod = getProduct.get(item.productId) as
          | { id: number; name: string; unit: string; stock_qty: number }
          | undefined;
        if (!prod) {
          throw new Error(`Alimento ID ${item.productId} não encontrado.`);
        }
        if (Number(prod.stock_qty) + 0.0001 < item.qty) {
          throw new Error(
            `Estoque insuficiente de "${prod.name}": disponível ${prod.stock_qty} ${prod.unit}, necessário ${item.qty} ${prod.unit}.`
          );
        }
      }

      const insertDonation = db
        .prepare(
          `INSERT INTO donations (donation_date, family_id, family_name, basket_name, baskets_count, notes, volunteer_id, volunteer_name, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))`
        )
        .run(
          donationDate,
          familyId,
          resolvedFamilyName,
          basketName,
          basketsCount,
          notes,
          volunteer.id,
          volunteer.name
        );

      const newDonationId = Number(insertDonation.lastInsertRowid);
      const insertItem = db.prepare(
        `INSERT INTO donation_items (donation_id, product_id, product_name, unit, qty)
         VALUES (?, ?, ?, ?, ?)`
      );
      const subStock = db.prepare(
        "UPDATE products SET stock_qty = ROUND(stock_qty - ?, 3) WHERE id = ?"
      );

      for (const item of validItems) {
        const prod = getProduct.get(item.productId) as {
          id: number;
          name: string;
          unit: string;
        };
        insertItem.run(
          newDonationId,
          prod.id,
          String(prod.name),
          String(prod.unit),
          item.qty
        );
        subStock.run(item.qty, prod.id);
      }

      return newDonationId;
    });

    return NextResponse.json({ ok: true, id: donationId });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Erro ao registrar doação.";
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
        .prepare("SELECT product_id, qty FROM donation_items WHERE donation_id = ?")
        .all(id);

      if (items.length === 0) {
        throw new Error("Doação não encontrada.");
      }

      const addStock = db.prepare(
        "UPDATE products SET stock_qty = ROUND(stock_qty + ?, 3) WHERE id = ?"
      );

      for (const item of items) {
        addStock.run(Number(item.qty), Number(item.product_id));
      }

      db.prepare("DELETE FROM donation_items WHERE donation_id = ?").run(id);
      db.prepare("DELETE FROM donations WHERE id = ?").run(id);
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Erro ao estornar doação.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
}

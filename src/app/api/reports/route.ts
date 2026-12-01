import { NextRequest, NextResponse } from "next/server";
import { getDb } from "@/lib/db";

export const runtime = "nodejs";

const MONTH_NAMES = [
  "Jan",
  "Fev",
  "Mar",
  "Abr",
  "Mai",
  "Jun",
  "Jul",
  "Ago",
  "Set",
  "Out",
  "Nov",
  "Dez",
];

export async function GET(req: NextRequest) {
  const db = getDb();
  const currentYear = String(new Date().getFullYear());
  const year = req.nextUrl.searchParams.get("year") || currentYear;

  const yearRows = db
    .prepare(
      `SELECT DISTINCT substr(entry_date, 1, 4) AS yr FROM entries
       UNION
       SELECT DISTINCT substr(donation_date, 1, 4) AS yr FROM donations
       ORDER BY yr DESC`
    )
    .all();

  const availableYearsSet = new Set<string>([currentYear]);
  for (const r of yearRows) {
    if (r.yr) availableYearsSet.add(String(r.yr));
  }
  const availableYears = Array.from(availableYearsSet).sort((a, b) =>
    b.localeCompare(a)
  );

  // Totals for selected year
  const entriesCountRow = db
    .prepare("SELECT COUNT(*) AS cnt FROM entries WHERE substr(entry_date, 1, 4) = ?")
    .get(year) as { cnt: number };

  const itemsInRow = db
    .prepare(
      `SELECT COALESCE(SUM(ei.qty), 0) AS total
       FROM entry_items ei
       JOIN entries e ON e.id = ei.entry_id
       WHERE substr(e.entry_date, 1, 4) = ?`
    )
    .get(year) as { total: number };

  const donationsAggRow = db
    .prepare(
      `SELECT
        COUNT(*) AS donations_cnt,
        COALESCE(SUM(baskets_count), 0) AS baskets_total,
        COUNT(DISTINCT family_name) AS families_cnt
       FROM donations
       WHERE substr(donation_date, 1, 4) = ?`
    )
    .get(year) as {
    donations_cnt: number;
    baskets_total: number;
    families_cnt: number;
  };

  const itemsOutRow = db
    .prepare(
      `SELECT COALESCE(SUM(di.qty), 0) AS total
       FROM donation_items di
       JOIN donations d ON d.id = di.donation_id
       WHERE substr(d.donation_date, 1, 4) = ?`
    )
    .get(year) as { total: number };

  const products = db
    .prepare("SELECT id, name, unit, basket_qty, stock_qty FROM products ORDER BY name ASC")
    .all()
    .map((p) => ({
      id: Number(p.id),
      name: String(p.name),
      unit: String(p.unit),
      basketQty: Number(p.basket_qty),
      stockQty: Number(p.stock_qty),
    }));

  const currentStockTotal = products.reduce((acc, p) => acc + p.stockQty, 0);
  const basketItems = products.filter((p) => p.basketQty > 0);
  const possibleBasketsNow =
    basketItems.length > 0
      ? Math.min(...basketItems.map((p) => Math.floor(p.stockQty / p.basketQty)))
      : 0;

  // Monthly breakdown
  const monthlyInRows = db
    .prepare(
      `SELECT substr(e.entry_date, 6, 2) AS m, COUNT(DISTINCT e.id) AS entries_cnt, COALESCE(SUM(ei.qty), 0) AS qty_in
       FROM entries e
       LEFT JOIN entry_items ei ON ei.entry_id = e.id
       WHERE substr(e.entry_date, 1, 4) = ?
       GROUP BY substr(e.entry_date, 6, 2)`
    )
    .all(year);

  const monthlyOutRows = db
    .prepare(
      `SELECT substr(d.donation_date, 6, 2) AS m, COALESCE(SUM(di.qty), 0) AS qty_out
       FROM donations d
       LEFT JOIN donation_items di ON di.donation_id = d.id
       WHERE substr(d.donation_date, 1, 4) = ?
       GROUP BY substr(d.donation_date, 6, 2)`
    )
    .all(year);

  const monthlyBasketsRows = db
    .prepare(
      `SELECT substr(donation_date, 6, 2) AS m, COALESCE(SUM(baskets_count), 0) AS baskets
       FROM donations
       WHERE substr(donation_date, 1, 4) = ?
       GROUP BY substr(donation_date, 6, 2)`
    )
    .all(year);

  const inMap = new Map<string, { entriesCnt: number; qtyIn: number }>();
  for (const r of monthlyInRows) {
    inMap.set(String(r.m), {
      entriesCnt: Number(r.entries_cnt),
      qtyIn: Number(r.qty_in),
    });
  }
  const outMap = new Map<string, number>();
  for (const r of monthlyOutRows) {
    outMap.set(String(r.m), Number(r.qty_out));
  }
  const basketsMap = new Map<string, number>();
  for (const r of monthlyBasketsRows) {
    basketsMap.set(String(r.m), Number(r.baskets));
  }

  const monthly = MONTH_NAMES.map((label, idx) => {
    const key = String(idx + 1).padStart(2, "0");
    const inData = inMap.get(key) || { entriesCnt: 0, qtyIn: 0 };
    return {
      month: key,
      label,
      entriesCount: inData.entriesCnt,
      itemsIn: inData.qtyIn,
      itemsOut: outMap.get(key) || 0,
      basketsDonated: basketsMap.get(key) || 0,
    };
  });

  // Per-product balance in the selected year
  const prodInRows = db
    .prepare(
      `SELECT ei.product_id, COALESCE(SUM(ei.qty), 0) AS qty_in
       FROM entry_items ei
       JOIN entries e ON e.id = ei.entry_id
       WHERE substr(e.entry_date, 1, 4) = ?
       GROUP BY ei.product_id`
    )
    .all(year);

  const prodOutRows = db
    .prepare(
      `SELECT di.product_id, COALESCE(SUM(di.qty), 0) AS qty_out
       FROM donation_items di
       JOIN donations d ON d.id = di.donation_id
       WHERE substr(d.donation_date, 1, 4) = ?
       GROUP BY di.product_id`
    )
    .all(year);

  const prodInMap = new Map<number, number>();
  for (const r of prodInRows) prodInMap.set(Number(r.product_id), Number(r.qty_in));
  const prodOutMap = new Map<number, number>();
  for (const r of prodOutRows) prodOutMap.set(Number(r.product_id), Number(r.qty_out));

  const productBalance = products.map((p) => ({
    id: p.id,
    name: p.name,
    unit: p.unit,
    basketQty: p.basketQty,
    qtyIn: prodInMap.get(p.id) || 0,
    qtyOut: prodOutMap.get(p.id) || 0,
    currentStock: p.stockQty,
  }));

  // Per-family summary in the selected year
  const familySummary = db
    .prepare(
      `SELECT
        family_name,
        COUNT(*) AS donations_cnt,
        COALESCE(SUM(baskets_count), 0) AS baskets_received,
        MAX(donation_date) AS last_date
       FROM donations
       WHERE substr(donation_date, 1, 4) = ?
       GROUP BY family_name
       ORDER BY baskets_received DESC, family_name ASC`
    )
    .all(year)
    .map((r) => ({
      familyName: String(r.family_name),
      donationsCount: Number(r.donations_cnt),
      basketsReceived: Number(r.baskets_received),
      lastDonationDate: String(r.last_date),
    }));

  return NextResponse.json({
    year,
    availableYears,
    summary: {
      entriesCount: Number(entriesCountRow.cnt),
      itemsIn: Number(itemsInRow.total),
      donationsCount: Number(donationsAggRow.donations_cnt),
      basketsDonated: Number(donationsAggRow.baskets_total),
      familiesHelped: Number(donationsAggRow.families_cnt),
      itemsOut: Number(itemsOutRow.total),
      currentStockTotal,
      possibleBasketsNow,
    },
    monthly,
    productBalance,
    familySummary,
  });
}

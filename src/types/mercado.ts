export const BASE_PATH = "";

export function apiUrl(path: string): string {
  return `${BASE_PATH}${path}`;
}

export interface Volunteer {
  id: number;
  name: string;
  phone: string;
  phoneFormatted?: string;
}

export interface Product {
  id: number;
  name: string;
  unit: string;
  defaultPack: number;
  basketQty: number;
  stockQty: number;
}

export interface MissingBasketItem {
  id: number;
  name: string;
  unit: string;
  missingQty: number;
}

export interface EntryItem {
  id: number;
  productId: number;
  productName: string;
  unit: string;
  packsCount: number;
  packLabel: string;
  qty: number;
}

export interface StockEntry {
  id: number;
  entryDate: string;
  label: string;
  notes: string;
  volunteerName: string;
  createdAt: string;
  totalItems: number;
  items: EntryItem[];
}

export interface Family {
  id: number;
  responsibleName: string;
  phone: string;
  address: string;
  membersCount: number;
  priority: "alta" | "normal" | "pontual" | string;
  notes: string;
  active: boolean;
  createdAt: string;
  totalBaskets: number;
  lastDonationDate: string | null;
}

export interface DonationItem {
  id: number;
  productId: number;
  productName: string;
  unit: string;
  qty: number;
}

export interface BasketDonation {
  id: number;
  donationDate: string;
  familyId: number | null;
  familyName: string;
  basketName: string;
  basketsCount: number;
  notes: string;
  volunteerName: string;
  createdAt: string;
  totalItems: number;
  items: DonationItem[];
}

export interface BasketTemplateItem {
  id: number;
  productId: number;
  productName: string;
  unit: string;
  qty: number;
  stockQty: number;
}

export interface BasketMissingItem {
  productId: number;
  productName: string;
  unit: string;
  missingQty: number;
}

export interface BasketTemplate {
  id: number;
  name: string;
  description: string;
  sortOrder: number;
  possibleCount: number;
  missingForNext: BasketMissingItem[];
  items: BasketTemplateItem[];
}

export interface ReportData {
  year: string;
  availableYears: string[];
  summary: {
    entriesCount: number;
    itemsIn: number;
    donationsCount: number;
    basketsDonated: number;
    familiesHelped: number;
    itemsOut: number;
    currentStockTotal: number;
    possibleBasketsNow: number;
  };
  monthly: Array<{
    month: string;
    label: string;
    entriesCount: number;
    itemsIn: number;
    itemsOut: number;
    basketsDonated: number;
  }>;
  productBalance: Array<{
    id: number;
    name: string;
    unit: string;
    basketQty: number;
    qtyIn: number;
    qtyOut: number;
    currentStock: number;
  }>;
  familySummary: Array<{
    familyName: string;
    donationsCount: number;
    basketsReceived: number;
    lastDonationDate: string;
  }>;
}

export interface PackOption {
  value: number;
  label: string;
}

export function getPackOptions(unit: string): PackOption[] {
  if (unit === "kg") {
    return [
      { value: 0.25, label: "250 g" },
      { value: 0.5, label: "500 g" },
      { value: 1, label: "1 kg" },
      { value: 2, label: "2 kg" },
      { value: 5, label: "5 kg" },
    ];
  }
  if (unit === "L") {
    return [
      { value: 0.2, label: "200 ml" },
      { value: 0.5, label: "500 ml" },
      { value: 0.9, label: "900 ml" },
      { value: 1, label: "1 L" },
      { value: 2, label: "2 L" },
    ];
  }
  return [
    { value: 1, label: `1 ${unit}` },
    { value: 2, label: `2 ${unit}` },
    { value: 6, label: `6 ${unit}` },
    { value: 12, label: `12 ${unit}` },
  ];
}

export function roundQty(val: number): number {
  return Math.round(val * 1000) / 1000;
}

export function formatQty(qty: number, unit: string): string {
  const clean = roundQty(qty);
  if (clean === 0) return `0 ${unit}`;
  if (unit === "kg" && Math.abs(clean) < 1) {
    return `${Math.round(clean * 1000)} g`;
  }
  if (unit === "L" && Math.abs(clean) < 1) {
    return `${Math.round(clean * 1000)} ml`;
  }
  return `${String(clean).replace(".", ",")} ${unit}`;
}

export function formatDateBR(isoDate: string | null | undefined): string {
  if (!isoDate) return "—";
  const parts = isoDate.slice(0, 10).split("-");
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}-${parts[1]}-${parts[0]}`;
}

export function todayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function lastSundayISO(): string {
  const now = new Date();
  const day = now.getDay(); // 0 = Sunday
  now.setDate(now.getDate() - day);
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

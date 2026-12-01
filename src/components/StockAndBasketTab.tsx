"use client";

import React, { useState } from "react";
import { ShoppingBasket, Pencil } from "lucide-react";
import {
  formatQty,
  type BasketTemplate,
  type Product,
} from "@/types/mercado";
import ProductsManagerModal from "./ProductsManagerModal";

interface StockAndBasketTabProps {
  products: Product[];
  baskets: BasketTemplate[];
  onRefresh: () => Promise<void>;
}

export default function StockAndBasketTab({
  products,
  baskets,
  onRefresh,
}: StockAndBasketTabProps) {
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  function openEdit(p: Product) {
    setEditingProduct(p);
    setShowModal(true);
  }

  return (
    <div className="space-y-4">
      {/* Compact Stock Availability per Basket Model */}
      {baskets.length > 0 && (
        <div className="bg-gradient-to-br from-emerald-700 to-teal-800 rounded-2xl p-4 text-white shadow-sm space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-emerald-100 text-xs font-bold uppercase tracking-wider">
              Capacidade do Estoque Atual
            </p>
            <ShoppingBasket className="w-5 h-5 text-emerald-200" />
          </div>

          <div className="grid grid-cols-3 gap-2">
            {baskets.map((b) => (
              <div
                key={b.id}
                className="bg-white/15 backdrop-blur-xs rounded-xl p-2.5 text-center"
              >
                <p className="text-2xl font-extrabold leading-none">
                  {b.possibleCount}
                </p>
                <p className="text-[11px] text-emerald-100 font-semibold mt-1 truncate">
                  {b.name.replace(/^Cesta\s+/i, "")}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Mobile Vertical Stock List */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
        <div className="px-4 py-3.5 border-b border-stone-100">
          <h2 className="text-sm font-extrabold text-stone-900">
            Saldo por Alimento
          </h2>
          <p className="text-[11px] text-stone-500">
            Quantidade atual disponível em estoque
          </p>
        </div>

        <div className="divide-y divide-stone-100">
          {products.map((p) => (
            <div
              key={p.id}
              className="px-4 py-3 flex items-center justify-between gap-3"
            >
              <div className="min-w-0">
                <p className="text-sm font-bold text-stone-900 truncate">
                  {p.name}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <span
                  className={`px-3 py-1 rounded-full text-xs font-extrabold ${
                    p.stockQty === 0
                      ? "bg-stone-100 text-stone-500"
                      : "bg-emerald-100 text-emerald-900"
                  }`}
                >
                  {formatQty(p.stockQty, p.unit)}
                </span>
                <button
                  onClick={() => openEdit(p)}
                  className="w-8 h-8 rounded-xl text-stone-400 active:bg-stone-100 active:text-emerald-700 flex items-center justify-center cursor-pointer"
                  title="Editar produto"
                >
                  <Pencil className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <ProductsManagerModal
        open={showModal}
        products={products}
        initialEditing={editingProduct}
        onClose={() => setShowModal(false)}
        onRefresh={onRefresh}
      />
    </div>
  );
}

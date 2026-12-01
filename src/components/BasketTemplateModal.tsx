"use client";

import React, { useEffect, useState } from "react";
import { Minus, Plus, Trash2, X } from "lucide-react";
import {
  apiUrl,
  formatQty,
  roundQty,
  type BasketTemplate,
  type Product,
} from "@/types/mercado";

interface BasketTemplateModalProps {
  open: boolean;
  products: Product[];
  editingBasket: BasketTemplate | null;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onSaved?: (savedId: number) => void;
}

export default function BasketTemplateModal({
  open,
  products,
  editingBasket,
  onClose,
  onRefresh,
  onSaved,
}: BasketTemplateModalProps) {
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (editingBasket) {
      setName(editingBasket.name);
      setDescription(editingBasket.description || "");
      const map: Record<number, number> = {};
      for (const item of editingBasket.items) {
        map[item.productId] = item.qty;
      }
      setQuantities(map);
    } else {
      setName("");
      setDescription("");
      setQuantities({});
    }
  }, [open, editingBasket]);

  if (!open) return null;

  function setItemQty(productId: number, val: number) {
    setQuantities((prev) => ({
      ...prev,
      [productId]: Math.max(0, roundQty(val)),
    }));
  }

  const selectedItems = products
    .map((p) => ({
      productId: p.id,
      qty: roundQty(quantities[p.id] || 0),
    }))
    .filter((i) => i.qty > 0);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (selectedItems.length === 0) {
      setError("Selecione pelo menos 1 alimento para esta cesta.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(apiUrl("/api/baskets"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editingBasket?.id,
          name,
          description,
          items: selectedItems,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao salvar cesta.");
      } else {
        await onRefresh();
        if (data.id && onSaved) {
          onSaved(Number(data.id));
        }
        onClose();
      }
    } catch {
      setError("Erro de conexão ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete() {
    if (!editingBasket) return;
    if (
      !window.confirm(
        `Deseja excluir o modelo "${editingBasket.name}"? O histórico de doações anteriores não será apagado.`
      )
    ) {
      return;
    }
    const res = await fetch(apiUrl(`/api/baskets?id=${editingBasket.id}`), {
      method: "DELETE",
    });
    if (res.ok) {
      await onRefresh();
      onClose();
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 max-h-[92dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-stone-200 rounded-full mx-auto sm:hidden shrink-0" />

        <div className="flex items-center justify-between shrink-0">
          <h3 className="text-base font-extrabold text-stone-900">
            {editingBasket ? `Editar: ${editingBasket.name}` : "Cadastrar Nova Cesta"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-100 text-stone-600 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-4 overflow-y-auto flex-1 pr-0.5"
        >
          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Nome do Modelo de Cesta *
            </label>
            <input
              type="text"
              required
              placeholder="Ex: Cesta Pequena, Cesta Média, Cesta Grande..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-12 px-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base font-medium"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1">
              Descrição (opcional)
            </label>
            <input
              type="text"
              placeholder="Ex: Ideal para 3 a 4 pessoas"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full h-11 px-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-bold uppercase tracking-wider text-stone-400">
                Alimentos que vão nesta cesta ({selectedItems.length})
              </label>
              {selectedItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setQuantities({})}
                  className="text-xs font-semibold text-stone-500 cursor-pointer"
                >
                  Zerar
                </button>
              )}
            </div>

            <div className="divide-y divide-stone-100 border border-stone-200 rounded-2xl overflow-hidden">
              {products.map((p) => {
                const qty = roundQty(quantities[p.id] || 0);
                const step = p.defaultPack || 1;
                return (
                  <div
                    key={p.id}
                    className={`px-3 py-2.5 flex items-center justify-between gap-2 ${
                      qty > 0 ? "bg-emerald-50/40" : "bg-white"
                    }`}
                  >
                    <span className="text-sm font-bold text-stone-900 truncate">
                      {p.name}
                    </span>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => setItemQty(p.id, qty - step)}
                        className="w-8 h-8 rounded-lg border border-stone-300 bg-white flex items-center justify-center text-stone-700 cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="min-w-[60px] text-center text-xs font-extrabold text-stone-900">
                        {formatQty(qty, p.unit)}
                      </span>
                      <button
                        type="button"
                        onClick={() => setItemQty(p.id, qty + step)}
                        className="w-8 h-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-semibold">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="h-12 rounded-xl bg-stone-100 text-stone-700 text-sm font-bold cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="h-12 rounded-xl bg-emerald-700 active:bg-emerald-800 text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
            >
              {saving
                ? "Salvando..."
                : editingBasket
                ? "Salvar Cesta"
                : "Criar Cesta"}
            </button>
          </div>

          {editingBasket && (
            <button
              type="button"
              onClick={handleDelete}
              className="w-full py-2.5 rounded-xl text-xs font-bold text-red-600 bg-red-50 active:bg-red-100 flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Excluir este modelo de cesta</span>
            </button>
          )}
        </form>
      </div>
    </div>
  );
}

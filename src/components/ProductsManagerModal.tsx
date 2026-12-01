"use client";

import React, { useEffect, useState } from "react";
import { Pencil, Plus, Trash2, X } from "lucide-react";
import {
  apiUrl,
  formatQty,
  getPackOptions,
  type Product,
} from "@/types/mercado";

interface ProductsManagerModalProps {
  open: boolean;
  products: Product[];
  initialEditing?: Product | null;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onProductCreated?: (newId: number) => void;
}

export default function ProductsManagerModal({
  open,
  products,
  initialEditing = null,
  onClose,
  onRefresh,
  onProductCreated,
}: ProductsManagerModalProps) {
  const [mode, setMode] = useState<"form" | "list">("form");
  const [editing, setEditing] = useState<Product | null>(initialEditing);

  const [name, setName] = useState("");
  const [unit, setUnit] = useState<"kg" | "L" | "un">("kg");
  const [defaultPack, setDefaultPack] = useState<number>(1);
  const [inBasket, setInBasket] = useState<boolean>(true);
  const [basketQty, setBasketQty] = useState<string>("1");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (initialEditing) {
      loadProductIntoForm(initialEditing);
      setMode("form");
    } else {
      resetForm();
      setMode("form");
    }
  }, [open, initialEditing]);

  function resetForm() {
    setEditing(null);
    setName("");
    setUnit("kg");
    setDefaultPack(1);
    setInBasket(true);
    setBasketQty("1");
    setError("");
  }

  function loadProductIntoForm(p: Product) {
    setEditing(p);
    setName(p.name);
    const cleanUnit = (["kg", "L", "un"].includes(p.unit) ? p.unit : "un") as
      | "kg"
      | "L"
      | "un";
    setUnit(cleanUnit);
    setDefaultPack(p.defaultPack || 1);
    setInBasket(p.basketQty > 0);
    setBasketQty(p.basketQty > 0 ? String(p.basketQty) : "1");
    setError("");
    setMode("form");
  }

  function handleUnitChange(newUnit: "kg" | "L" | "un") {
    setUnit(newUnit);
    if (newUnit === "kg") {
      setDefaultPack(1);
      setBasketQty("1");
    } else if (newUnit === "L") {
      setDefaultPack(1);
      setBasketQty("1");
    } else {
      setDefaultPack(1);
      setBasketQty("1");
    }
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const finalBasketQty = inBasket ? Math.max(0.01, Number(basketQty || 1)) : 0;
      const res = await fetch(apiUrl("/api/products"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing?.id,
          name,
          unit,
          defaultPack,
          basketQty: finalBasketQty,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao salvar produto.");
      } else {
        await onRefresh();
        if (!editing && data.id && onProductCreated) {
          onProductCreated(Number(data.id));
        }
        onClose();
      }
    } catch {
      setError("Erro de conexão ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(p: Product): Promise<boolean> {
    if (!window.confirm(`Deseja remover o produto "${p.name}" do catálogo?`)) {
      return false;
    }
    setError("");
    const res = await fetch(apiUrl(`/api/products?id=${p.id}`), { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      setError(data.error || "Não foi possível remover.");
      return false;
    } else {
      await onRefresh();
      return true;
    }
  }

  if (!open) return null;

  const packOpts = getPackOptions(unit);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 max-h-[90dvh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="w-10 h-1.5 bg-stone-200 rounded-full mx-auto sm:hidden shrink-0" />

        {/* Header */}
        <div className="flex items-center justify-between shrink-0">
          <h3 className="text-base font-extrabold text-stone-900">
            {editing ? `Editar: ${editing.name}` : "Cadastro de Produtos"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-stone-100 text-stone-600 flex items-center justify-center cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 gap-1.5 bg-stone-100 p-1 rounded-xl shrink-0">
          <button
            type="button"
            onClick={() => {
              if (mode === "list") resetForm();
              setMode("form");
            }}
            className={`py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
              mode === "form"
                ? "bg-white text-emerald-800 shadow-xs"
                : "text-stone-500"
            }`}
          >
            {editing ? "Editar Produto" : "+ Novo Produto"}
          </button>
          <button
            type="button"
            onClick={() => {
              setError("");
              setMode("list");
            }}
            className={`py-2 rounded-lg text-xs font-extrabold transition cursor-pointer ${
              mode === "list"
                ? "bg-white text-emerald-800 shadow-xs"
                : "text-stone-500"
            }`}
          >
            Cadastrados ({products.length})
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-semibold shrink-0">
            {error}
          </div>
        )}

        {/* Content Body */}
        {mode === "form" ? (
          <form
            onSubmit={handleSave}
            className="space-y-4 overflow-y-auto pr-0.5"
          >
            {/* Nome */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                Nome do Produto *
              </label>
              <input
                type="text"
                required
                placeholder="Ex: Lentilha, Sardinha, Achocolatado..."
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-12 px-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base font-medium"
              />
            </div>

            {/* Medida */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                Como esse produto é medido?
              </label>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { id: "kg" as const, label: "Peso (kg/g)" },
                  { id: "L" as const, label: "Líquido (L/ml)" },
                  { id: "un" as const, label: "Unidade (un)" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleUnitChange(opt.id)}
                    className={`py-2.5 px-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      unit === opt.id
                        ? "bg-emerald-700 text-white border-emerald-700"
                        : "bg-stone-50 text-stone-700 border-stone-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Embalagem mais comum */}
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                Tamanho padrão ao selecionar na Entrada
              </label>
              <div className="flex flex-wrap gap-2">
                {packOpts.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDefaultPack(opt.value)}
                    className={`flex-1 min-w-[64px] py-2 px-2.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                      defaultPack === opt.value
                        ? "bg-stone-900 text-white border-stone-900"
                        : "bg-stone-50 text-stone-700 border-stone-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Cesta padrão */}
            <div className="bg-stone-50 rounded-2xl p-3.5 border border-stone-200/80 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-stone-800">
                    Faz parte da cesta básica padrão?
                  </p>
                  <p className="text-[11px] text-stone-500">
                    Usado para calcular quantas cestas completas o estoque fecha
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={inBasket}
                  onChange={(e) => setInBasket(e.target.checked)}
                  className="w-5 h-5 rounded accent-emerald-700 cursor-pointer shrink-0"
                />
              </div>

              {inBasket && (
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Quantidade em 1 cesta ({unit})
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0.01"
                    step="any"
                    required
                    value={basketQty}
                    onChange={(e) => setBasketQty(e.target.value)}
                    className="w-full h-11 px-3.5 rounded-xl border border-stone-300 bg-white focus:border-emerald-600 outline-none text-base font-bold"
                  />
                  <p className="text-[11px] text-stone-500 mt-1">
                    {unit === "kg"
                      ? "Ex: 5 para 5 kg, 1 para 1 kg, 0.5 para 500 g"
                      : unit === "L"
                      ? "Ex: 1 para 1 L, 0.9 para 900 ml"
                      : "Ex: 1 para 1 unidade, 2 para 2 unidades"}
                  </p>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={editing && !initialEditing ? resetForm : onClose}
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
                  : editing
                  ? "Salvar Alterações"
                  : "Cadastrar Produto"}
              </button>
            </div>

            {editing && (
              <button
                type="button"
                onClick={async () => {
                  const deleted = await handleDelete(editing);
                  if (deleted) onClose();
                }}
                className="w-full py-2.5 rounded-xl text-xs font-bold text-red-600 bg-red-50 active:bg-red-100 flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Excluir este produto</span>
              </button>
            )}
          </form>
        ) : (
          <div className="space-y-2 overflow-y-auto flex-1 pr-0.5">
            <button
              type="button"
              onClick={() => {
                resetForm();
                setMode("form");
              }}
              className="w-full py-2.5 rounded-xl border border-dashed border-emerald-600 bg-emerald-50/60 text-emerald-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Adicionar Novo Produto
            </button>

            <div className="divide-y divide-stone-100 border border-stone-200 rounded-2xl overflow-hidden">
              {products.map((p) => (
                <div
                  key={p.id}
                  className="px-3.5 py-2.5 flex items-center justify-between gap-2 bg-white"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-stone-900 truncate">
                      {p.name}
                    </p>
                    <p className="text-[11px] text-stone-500">
                      Saldo: {formatQty(p.stockQty, p.unit)} •{" "}
                      {p.basketQty > 0
                        ? `Cesta: ${formatQty(p.basketQty, p.unit)}`
                        : "Avulso"}
                    </p>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => loadProductIntoForm(p)}
                      className="w-8 h-8 rounded-lg bg-stone-100 text-stone-700 flex items-center justify-center cursor-pointer"
                      title="Editar"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(p)}
                      className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center cursor-pointer"
                      title="Remover"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

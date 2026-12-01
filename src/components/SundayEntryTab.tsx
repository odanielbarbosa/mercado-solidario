"use client";

import React, { useState } from "react";
import {
  Calendar,
  Check,
  Minus,
  Pencil,
  Plus,
  Trash2,
  ShoppingBag,
} from "lucide-react";
import {
  apiUrl,
  formatDateBR,
  formatQty,
  getPackOptions,
  lastSundayISO,
  roundQty,
  todayISO,
  type Product,
  type StockEntry,
} from "@/types/mercado";
import DatePickerBR from "./DatePickerBR";
import ProductsManagerModal from "./ProductsManagerModal";

interface BagItem {
  key: string;
  productId: number;
  productName: string;
  unit: string;
  packsCount: number;
  packSize: number;
  packLabel: string;
  qty: number;
}

interface SundayEntryTabProps {
  products: Product[];
  entries: StockEntry[];
  onRefresh: () => Promise<void>;
}

export default function SundayEntryTab({
  products,
  entries,
  onRefresh,
}: SundayEntryTabProps) {
  const [entryDate, setEntryDate] = useState(todayISO());
  const [notes, setNotes] = useState("");

  // Step-by-step mobile selector: Alimento + Quantidade + Peso/Tamanho
  const [selectedProductId, setSelectedProductId] = useState<number>(0);
  const [packsCount, setPacksCount] = useState<number>(1);
  const [packSize, setPackSize] = useState<number>(1);

  // Added items waiting to be saved
  const [bag, setBag] = useState<BagItem[]>([]);
  const [showProductModal, setShowProductModal] = useState(false);
  const [modalEditingProduct, setModalEditingProduct] =
    useState<Product | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const currentProduct =
    products.find((p) => p.id === selectedProductId) || null;
  const packOptions = currentProduct ? getPackOptions(currentProduct.unit) : [];
  const currentPackLabel =
    packOptions.find((o) => o.value === packSize)?.label ||
    (currentProduct ? formatQty(packSize, currentProduct.unit) : "");

  function selectProduct(p: Product) {
    if (selectedProductId === p.id) {
      setSelectedProductId(0);
      return;
    }
    setSelectedProductId(p.id);
    setPackSize(p.defaultPack || 1);
    setPacksCount(1);
    setMessage(null);
  }

  function addItemToBag() {
    if (!currentProduct || packsCount <= 0) return;
    setMessage(null);
    const key = `${currentProduct.id}-${packSize}`;
    const addedQty = roundQty(packsCount * packSize);

    setBag((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key
            ? {
                ...i,
                packsCount: i.packsCount + packsCount,
                qty: roundQty((i.packsCount + packsCount) * i.packSize),
              }
            : i
        );
      }
      return [
        ...prev,
        {
          key,
          productId: currentProduct.id,
          productName: currentProduct.name,
          unit: currentProduct.unit,
          packsCount,
          packSize,
          packLabel: currentPackLabel,
          qty: addedQty,
        },
      ];
    });

    // Reset quantity back to 1 for quick next tap
    setPacksCount(1);
  }

  function updateBagItemCount(key: string, delta: number) {
    setBag((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const nextCount = item.packsCount + delta;
          if (nextCount <= 0) return null;
          return {
            ...item,
            packsCount: nextCount,
            qty: roundQty(nextCount * item.packSize),
          };
        })
        .filter((x): x is BagItem => x !== null)
    );
  }

  function removeBagItem(key: string) {
    setBag((prev) => prev.filter((i) => i.key !== key));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);

    if (bag.length === 0) {
      setMessage({
        type: "err",
        text: "Toque em '+ Incluir na Entrada' acima antes de salvar.",
      });
      return;
    }

    setSaving(true);
    try {
      const totalPackages = bag.reduce((acc, i) => acc + i.packsCount, 0);
      const res = await fetch(apiUrl("/api/entries"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          entryDate,
          notes,
          items: bag.map((i) => ({
            productId: i.productId,
            packsCount: i.packsCount,
            packLabel: i.packLabel,
            qty: i.qty,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({
          type: "err",
          text: data.error || "Erro ao registrar entrada.",
        });
      } else {
        setBag([]);
        setNotes("");
        setMessage({
          type: "ok",
          text: `Entrada salva! +${totalPackages} pacote(s)/un somados ao estoque.`,
        });
        await onRefresh();
      }
    } catch {
      setMessage({ type: "err", text: "Erro de conexão ao salvar." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(entryId: number) {
    if (
      !window.confirm(
        "Estornar este lançamento? Os itens serão subtraídos do estoque."
      )
    ) {
      return;
    }
    const res = await fetch(apiUrl(`/api/entries?id=${entryId}`), { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Não foi possível estornar.");
    } else {
      await onRefresh();
    }
  }

  return (
    <div className="space-y-4">
      {/* 1. Data da Arrecadação */}
      <div className="bg-white rounded-2xl p-4 shadow-xs border border-stone-200/80 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <label className="text-sm font-bold text-stone-800">
            Data da Arrecadação
          </label>
          <button
            type="button"
            onClick={() => setEntryDate(lastSundayISO())}
            className="inline-flex items-center gap-1 text-xs font-semibold bg-emerald-50 text-emerald-800 active:bg-emerald-100 px-2.5 py-1.5 rounded-lg cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5" />
            Domingo ({formatDateBR(lastSundayISO())})
          </button>
        </div>
        <DatePickerBR
          value={entryDate}
          onChange={(iso) => setEntryDate(iso)}
          required
        />
      </div>

      {/* 2. Seletor Mobile: Alimento -> Quantidade -> Peso/Tamanho */}
      <div className="bg-white rounded-2xl p-4 shadow-xs border border-stone-200/80 space-y-4">
        {/* Passo 1: Alimento */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
              1. Escolha o Alimento
            </p>
            <button
              type="button"
              disabled={!currentProduct}
              onClick={() => {
                if (!currentProduct) return;
                setModalEditingProduct(currentProduct);
                setShowProductModal(true);
              }}
              className={`inline-flex items-center gap-1 text-xs font-bold px-2.5 py-1 rounded-lg transition ${
                currentProduct
                  ? "text-emerald-700 bg-emerald-50 active:bg-emerald-100 cursor-pointer"
                  : "text-stone-400 bg-stone-100 opacity-60 cursor-not-allowed"
              }`}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span>Editar Produto</span>
            </button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {products.map((p) => {
              const isSelected = currentProduct?.id === p.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => selectProduct(p)}
                  className={`py-3 px-2 rounded-xl text-xs font-bold text-center leading-tight transition cursor-pointer border ${
                    isSelected
                      ? "bg-emerald-700 text-white border-emerald-700 shadow-xs"
                      : "bg-stone-50 text-stone-800 border-stone-200 active:bg-stone-100"
                  }`}
                >
                  <span className="block truncate">{p.name}</span>
                </button>
              );
            })}
            <button
              type="button"
              onClick={() => {
                setModalEditingProduct(null);
                setShowProductModal(true);
              }}
              className="py-3 px-2 rounded-xl text-xs font-bold text-center leading-tight border border-dashed border-emerald-500 text-emerald-800 bg-emerald-50/40 active:bg-emerald-100 flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Novo</span>
            </button>
          </div>
        </div>

        {/* Passo 2: Quantidade */}
        {currentProduct && (
          <div>
            <div className="flex items-center justify-between mb-2">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-400">
                2. Quantidade
              </p>
              <div className="flex items-center gap-1.5">
                {[1, 2, 5, 10].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setPacksCount(preset)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                      packsCount === preset
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-stone-100 text-stone-600 active:bg-stone-200"
                    }`}
                  >
                    {preset}x
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => setPacksCount((c) => Math.max(1, c - 1))}
                className="w-12 h-12 rounded-2xl border border-stone-300 bg-stone-50 active:bg-stone-200 flex items-center justify-center text-stone-800 cursor-pointer shrink-0"
              >
                <Minus className="w-5 h-5" />
              </button>

              <input
                type="number"
                inputMode="numeric"
                min="1"
                value={packsCount}
                onChange={(e) =>
                  setPacksCount(Math.max(1, Math.floor(Number(e.target.value || 1))))
                }
                className="flex-1 h-12 text-center text-xl font-extrabold rounded-2xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-stone-900"
              />

              <button
                type="button"
                onClick={() => setPacksCount((c) => c + 1)}
                className="w-12 h-12 rounded-2xl bg-emerald-700 active:bg-emerald-800 text-white flex items-center justify-center cursor-pointer shrink-0"
              >
                <Plus className="w-5 h-5" />
              </button>
            </div>
          </div>
        )}

        {/* Passo 3: Peso / Tamanho */}
        {currentProduct && (
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-stone-400 mb-2">
              3. Peso / Tamanho de cada unidade
            </p>
            <div className="flex flex-wrap gap-2">
              {packOptions.map((opt) => {
                const active = packSize === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setPackSize(opt.value)}
                    className={`flex-1 min-w-[68px] py-2.5 px-3 rounded-xl text-sm font-bold border transition cursor-pointer ${
                      active
                        ? "bg-emerald-700 text-white border-emerald-700 shadow-xs"
                        : "bg-stone-50 text-stone-800 border-stone-200 active:bg-stone-100"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Botão Adicionar */}
        {currentProduct && (
          <button
            type="button"
            onClick={addItemToBag}
            className="w-full h-12 rounded-2xl bg-stone-900 active:bg-stone-800 text-white font-bold text-sm flex items-center justify-center gap-2 shadow-xs cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>
              Incluir: {currentProduct.name} • {packsCount}x {currentPackLabel} (
              {formatQty(roundQty(packsCount * packSize), currentProduct.unit)})
            </span>
          </button>
        )}
      </div>

      {/* 3. Sacola da Entrada Atual */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl p-4 shadow-xs border border-stone-200/80 space-y-3.5"
      >
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
            <ShoppingBag className="w-4 h-4 text-emerald-700" />
            Itens para entrar no estoque ({bag.length})
          </h3>
          {bag.length > 0 && (
            <button
              type="button"
              onClick={() => setBag([])}
              className="text-xs font-semibold text-red-600 cursor-pointer"
            >
              Limpar tudo
            </button>
          )}
        </div>

        {bag.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-stone-50/70 py-5 px-3 text-center text-xs text-stone-500">
            Selecione o alimento, a quantidade e o peso acima e toque em{" "}
            <strong>Incluir</strong> para montar a entrada.
          </div>
        ) : (
          <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
            {bag.map((item) => (
              <div
                key={item.key}
                className="p-3 bg-emerald-50/30 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-sm font-bold text-stone-900 truncate">
                    {item.productName}
                  </p>
                  <p className="text-xs text-emerald-800 font-semibold">
                    {item.packsCount}x {item.packLabel}{" "}
                    <span className="text-stone-500 font-normal">
                      (= {formatQty(item.qty, item.unit)})
                    </span>
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => updateBagItemCount(item.key, -1)}
                    className="w-8 h-8 rounded-lg border border-stone-300 bg-white flex items-center justify-center text-stone-700 cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => updateBagItemCount(item.key, 1)}
                    className="w-8 h-8 rounded-lg border border-stone-300 bg-white flex items-center justify-center text-stone-700 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeBagItem(item.key)}
                    className="w-8 h-8 rounded-lg bg-red-50 text-red-600 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}

        <input
          type="text"
          placeholder="Observação opcional (ex: Culto da noite)"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full h-11 px-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base"
        />

        {message && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
              message.type === "ok"
                ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
                : "bg-red-50 border border-red-200 text-red-700"
            }`}
          >
            {message.text}
          </div>
        )}

        <button
          type="submit"
          disabled={saving || bag.length === 0}
          className="w-full h-13 rounded-2xl bg-emerald-700 active:bg-emerald-800 disabled:opacity-45 text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
        >
          <Check className="w-5 h-5" />
          <span>
            {saving ? "Salvando..." : "Confirmar Entrada no Estoque"}
          </span>
        </button>
      </form>

      {/* 4. Histórico Mobile Compacto */}
      <div className="bg-white rounded-2xl shadow-xs border border-stone-200/80 overflow-hidden">
        <div className="px-4 py-3.5 border-b border-stone-100">
          <h3 className="text-sm font-extrabold text-stone-900">
            Últimas Entradas
          </h3>
        </div>

        {entries.length === 0 ? (
          <div className="p-6 text-center text-stone-400 text-xs">
            Nenhuma entrada registrada ainda.
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {entries.map((entry) => (
              <div key={entry.id} className="p-4 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 font-bold text-xs">
                      {formatDateBR(entry.entryDate)}
                    </span>
                    <span className="text-xs text-stone-500">
                      por {entry.volunteerName}
                    </span>
                  </div>

                  <button
                    onClick={() => handleDelete(entry.id)}
                    className="p-2 text-stone-400 active:text-red-600 rounded-lg cursor-pointer"
                    title="Estornar lançamento"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {entry.notes && (
                  <p className="text-xs text-stone-500 italic">
                    Obs: {entry.notes}
                  </p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {entry.items.map((it) => (
                    <span
                      key={it.id}
                      className="text-xs bg-stone-100 text-stone-800 px-2.5 py-1 rounded-lg"
                    >
                      <strong>{it.productName}:</strong>{" "}
                      {it.packLabel
                        ? `${it.packsCount}x ${it.packLabel}`
                        : formatQty(it.qty, it.unit)}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
      <ProductsManagerModal
        open={showProductModal}
        products={products}
        initialEditing={modalEditingProduct}
        onClose={() => setShowProductModal(false)}
        onRefresh={onRefresh}
        onProductCreated={(newId) => {
          setSelectedProductId(newId);
          setPacksCount(1);
        }}
      />
    </div>
  );
}

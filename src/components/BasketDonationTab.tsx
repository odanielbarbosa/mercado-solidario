"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Gift,
  Minus,
  Plus,
  Pencil,
  Trash2,
  Check,
  AlertTriangle,
  ShoppingBasket,
  Layers,
} from "lucide-react";
import {
  apiUrl,
  formatDateBR,
  formatQty,
  roundQty,
  todayISO,
  type BasketDonation,
  type BasketTemplate,
  type Family,
  type Product,
} from "@/types/mercado";
import DatePickerBR from "./DatePickerBR";
import BasketTemplateModal from "./BasketTemplateModal";

interface BasketDonationTabProps {
  products: Product[];
  baskets: BasketTemplate[];
  families: Family[];
  donations: BasketDonation[];
  onRefresh: () => Promise<void>;
  onGoToFamilies: () => void;
}

export default function BasketDonationTab({
  products,
  baskets,
  families,
  donations,
  onRefresh,
  onGoToFamilies,
}: BasketDonationTabProps) {
  const activeFamilies = families.filter((f) => f.active);

  const [donationMode, setDonationMode] = useState<"basket" | "loose">("basket");
  const [selectedBasketId, setSelectedBasketId] = useState<number>(0);
  const [showBasketModal, setShowBasketModal] = useState(false);
  const [editingBasket, setEditingBasket] = useState<BasketTemplate | null>(
    null
  );

  const [donationDate, setDonationDate] = useState(todayISO());
  const [familyMode, setFamilyMode] = useState<"registered" | "custom">(
    activeFamilies.length > 0 ? "registered" : "custom"
  );
  const [familyId, setFamilyId] = useState<string>("");
  const [customFamilyName, setCustomFamilyName] = useState("");
  const [basketsCount, setBasketsCount] = useState<number>(1);
  const [notes, setNotes] = useState("");
  const [quantities, setQuantities] = useState<Record<number, number>>({});
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  const selectedBasket =
    baskets.find((b) => b.id === selectedBasketId) || baskets[0] || null;

  // Calculate optimal combined mix from current stock (largest basket to smallest)
  const combinedMix = useMemo(() => {
    if (baskets.length === 0 || products.length === 0) return [];
    const remaining = new Map<number, number>();
    for (const p of products) {
      remaining.set(p.id, p.stockQty);
    }

    // Sort baskets by total weight/qty descending (Grande -> Média -> Pequena)
    const sortedDesc = [...baskets].sort((a, b) => {
      const sumA = a.items.reduce((acc, i) => acc + i.qty, 0);
      const sumB = b.items.reduce((acc, i) => acc + i.qty, 0);
      return sumB - sumA;
    });

    const result: Array<{ id: number; name: string; count: number }> = [];
    for (const b of sortedDesc) {
      if (b.items.length === 0) continue;
      let maxCanMake = Infinity;
      for (const it of b.items) {
        const avail = remaining.get(it.productId) || 0;
        const can = it.qty > 0 ? Math.floor((avail + 0.0001) / it.qty) : 0;
        if (can < maxCanMake) maxCanMake = can;
      }
      if (maxCanMake > 0 && Number.isFinite(maxCanMake)) {
        result.push({ id: b.id, name: b.name, count: maxCanMake });
        for (const it of b.items) {
          const prev = remaining.get(it.productId) || 0;
          remaining.set(
            it.productId,
            Math.max(0, roundQty(prev - it.qty * maxCanMake))
          );
        }
      }
    }
    return result;
  }, [baskets, products]);

  useEffect(() => {
    if (baskets.length > 0 && selectedBasketId === 0) {
      setSelectedBasketId(baskets[0].id);
      applyTemplateQuantities(baskets[0], 1);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baskets]);

  useEffect(() => {
    if (
      activeFamilies.length > 0 &&
      familyMode === "custom" &&
      !customFamilyName
    ) {
      setFamilyMode("registered");
    }
  }, [activeFamilies.length, familyMode, customFamilyName]);

  function applyTemplateQuantities(
    tpl: BasketTemplate | null,
    multiplier: number
  ) {
    if (!tpl) return;
    const next: Record<number, number> = {};
    for (const item of tpl.items) {
      next[item.productId] = roundQty(item.qty * multiplier);
    }
    setQuantities(next);
  }

  function switchDonationMode(mode: "basket" | "loose") {
    setDonationMode(mode);
    setMessage(null);
    if (mode === "loose") {
      setQuantities({});
    } else if (selectedBasket) {
      setBasketsCount(1);
      applyTemplateQuantities(selectedBasket, 1);
    }
  }

  function handleSelectBasket(tpl: BasketTemplate) {
    setDonationMode("basket");
    setSelectedBasketId(tpl.id);
    setBasketsCount(1);
    applyTemplateQuantities(tpl, 1);
    setMessage(null);
  }

  function handleBasketsCountChange(newCount: number) {
    const clean = Math.max(1, newCount);
    setBasketsCount(clean);
    applyTemplateQuantities(selectedBasket, clean);
  }

  function setItemQty(productId: number, val: number) {
    setQuantities((prev) => ({
      ...prev,
      [productId]: Math.max(0, roundQty(val)),
    }));
  }

  const selectedItems = products
    .map((p) => ({
      productId: p.id,
      name: p.name,
      unit: p.unit,
      stockQty: p.stockQty,
      qty: roundQty(quantities[p.id] || 0),
    }))
    .filter((i) => i.qty > 0);

  const overStockItems = selectedItems.filter(
    (i) => i.qty > i.stockQty + 0.0001
  );

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);

    if (familyMode === "registered" && !familyId) {
      setMessage({
        type: "err",
        text: "Selecione qual família vai receber a cesta.",
      });
      return;
    }
    if (familyMode === "custom" && !customFamilyName.trim()) {
      setMessage({
        type: "err",
        text: "Informe o nome da família ou destinatário.",
      });
      return;
    }
    if (selectedItems.length === 0) {
      setMessage({
        type: "err",
        text: "Inclua pelo menos 1 alimento para dar baixa no estoque.",
      });
      return;
    }
    if (overStockItems.length > 0) {
      setMessage({
        type: "err",
        text: `Estoque insuficiente em: ${overStockItems
          .map((i) => i.name)
          .join(", ")}.`,
      });
      return;
    }

    setSaving(true);
    try {
      const isLoose = donationMode === "loose";
      const basketLabel = isLoose
        ? "Doação Avulsa"
        : selectedBasket?.name || "Cesta Básica";
      const finalBasketsCount = isLoose ? 0 : basketsCount;
      const res = await fetch(apiUrl("/api/donations"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          donationDate,
          familyId: familyMode === "registered" ? Number(familyId) : null,
          familyName: familyMode === "custom" ? customFamilyName.trim() : "",
          basketName: basketLabel,
          basketsCount: finalBasketsCount,
          notes,
          items: selectedItems.map((i) => ({
            productId: i.productId,
            qty: i.qty,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage({
          type: "err",
          text: data.error || "Erro ao registrar saída.",
        });
      } else {
        setNotes("");
        setCustomFamilyName("");
        setFamilyId("");
        setBasketsCount(1);
        setMessage({
          type: "ok",
          text: isLoose
            ? "Doação avulsa registrada! Baixa automática feita no estoque."
            : `${basketsCount}x ${basketLabel} registrada! Baixa automática feita no estoque.`,
        });
        await onRefresh();
        if (isLoose) {
          setQuantities({});
        } else if (selectedBasket) {
          applyTemplateQuantities(selectedBasket, 1);
        }
      }
    } catch {
      setMessage({ type: "err", text: "Erro de conexão ao salvar." });
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: number) {
    if (
      !window.confirm(
        "Estornar esta saída? Os alimentos retornarão ao saldo do estoque."
      )
    ) {
      return;
    }
    const res = await fetch(apiUrl(`/api/donations?id=${id}`), { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Erro ao estornar.");
    } else {
      await onRefresh();
    }
  }

  return (
    <div className="space-y-4">
      {/* Seletor de Tipo de Saída: Cesta ou Itens Avulsos */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-1.5 grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => switchDonationMode("basket")}
          className={`h-11 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            donationMode === "basket"
              ? "bg-emerald-700 text-white shadow-xs"
              : "text-stone-600 active:bg-stone-100"
          }`}
        >
          <ShoppingBasket className="w-4 h-4" />
          <span>Doar Cesta</span>
        </button>
        <button
          type="button"
          onClick={() => switchDonationMode("loose")}
          className={`h-11 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 transition cursor-pointer ${
            donationMode === "loose"
              ? "bg-emerald-700 text-white shadow-xs"
              : "text-stone-600 active:bg-stone-100"
          }`}
        >
          <Gift className="w-4 h-4" />
          <span>Itens Avulsos</span>
        </button>
      </div>

      {/* 1. Modelos de Cestas + Capacidade do Estoque */}
      {donationMode === "basket" && (
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-extrabold text-stone-900 flex items-center gap-1.5">
              <ShoppingBasket className="w-4 h-4 text-emerald-700" />
              Modelos de Cestas
            </h2>
            <p className="text-[11px] text-stone-500">
              Toque em um modelo para montar e dar baixa
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setEditingBasket(null);
              setShowBasketModal(true);
            }}
            className="inline-flex items-center gap-1 bg-stone-900 active:bg-stone-800 text-white text-xs font-bold px-3 py-2 rounded-xl cursor-pointer shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Nova Cesta</span>
          </button>
        </div>

        {/* Combined mix suggestion banner */}
        <div className="rounded-xl bg-emerald-50 border border-emerald-200/80 p-3 space-y-1">
          <p className="text-[11px] font-bold text-emerald-900 flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-emerald-700" />
            Com o estoque atual dá para montar junto:
          </p>
          {combinedMix.length === 0 ? (
            <p className="text-xs text-emerald-800/80">
              Ainda não há estoque suficiente para fechar nenhuma cesta completa.
            </p>
          ) : (
            <div className="flex flex-wrap gap-1.5 pt-0.5">
              {combinedMix.map((m) => (
                <span
                  key={m.id}
                  className="text-xs font-extrabold bg-emerald-700 text-white px-2.5 py-1 rounded-lg"
                >
                  {m.count}x {m.name}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* List of basket templates */}
        <div className="space-y-2">
          {baskets.map((b) => {
            const isSelected = selectedBasket?.id === b.id;
            return (
              <div
                key={b.id}
                onClick={() => handleSelectBasket(b)}
                className={`p-3 rounded-xl border transition cursor-pointer ${
                  isSelected
                    ? "border-emerald-600 bg-emerald-50/50 ring-1 ring-emerald-600/20"
                    : "border-stone-200 bg-stone-50/40 active:bg-stone-100"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <p className="text-sm font-extrabold text-stone-900 truncate">
                        {b.name}
                      </p>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[11px] font-extrabold shrink-0 ${
                          b.possibleCount > 0
                            ? "bg-emerald-700 text-white"
                            : "bg-stone-200 text-stone-600"
                        }`}
                      >
                        Dá p/ {b.possibleCount}
                      </span>
                    </div>
                    <p className="text-[11px] text-stone-500 mt-0.5">
                      {b.description ? `${b.description} • ` : ""}
                      {b.items.length} alimento(s)
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setEditingBasket(b);
                      setShowBasketModal(true);
                    }}
                    className="w-8 h-8 rounded-lg bg-white border border-stone-200 text-stone-500 active:text-emerald-700 flex items-center justify-center shrink-0 cursor-pointer"
                    title="Editar itens desta cesta"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* Show missing hint when selected and cannot make next */}
                {isSelected && b.missingForNext.length > 0 && (
                  <p className="text-[11px] text-amber-800 mt-2 pt-2 border-t border-stone-200/70">
                    <strong>
                      Falta p/ a {b.possibleCount + 1}ª {b.name}:
                    </strong>{" "}
                    {b.missingForNext
                      .slice(0, 4)
                      .map(
                        (m) => `${formatQty(m.missingQty, m.unit)} ${m.productName}`
                      )
                      .join(", ")}
                    {b.missingForNext.length > 4
                      ? ` e +${b.missingForNext.length - 4}`
                      : ""}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </div>
      )}

      {/* 2. Formulário de Montagem e Doação */}
      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-4 space-y-4"
      >
        <div className="pb-3 border-b border-stone-100">
          <h2 className="text-base font-extrabold text-stone-900 flex items-center gap-1.5">
            <Gift className="w-4 h-4 text-emerald-700" />
            {donationMode === "loose"
              ? "Doar Itens Avulsos"
              : `Doar: ${selectedBasket?.name || "Cesta Básica"}`}
          </h2>
          <p className="text-xs text-stone-500">
            {donationMode === "loose"
              ? "Escolha apenas os alimentos que vão sair, sem contar como cesta"
              : "Os alimentos abaixo serão baixados automaticamente do estoque"}
          </p>
        </div>

        {/* Família */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <label className="text-xs font-bold text-stone-700">
              Família Beneficiada *
            </label>
            <div className="flex items-center gap-2.5 text-xs">
              <button
                type="button"
                onClick={() =>
                  setFamilyMode(
                    familyMode === "registered" ? "custom" : "registered"
                  )
                }
                className="text-emerald-700 font-semibold cursor-pointer"
              >
                {familyMode === "registered" ? "Avulso" : "Cadastradas"}
              </button>
              <button
                type="button"
                onClick={onGoToFamilies}
                className="text-stone-500 underline cursor-pointer"
              >
                + Nova
              </button>
            </div>
          </div>

          {familyMode === "registered" ? (
            <select
              value={familyId}
              onChange={(e) => setFamilyId(e.target.value)}
              className="w-full h-12 px-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base"
            >
              <option value="">Selecione a família...</option>
              {activeFamilies.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.responsibleName} ({f.membersCount}p
                  {f.lastDonationDate
                    ? ` • Últ: ${formatDateBR(f.lastDonationDate)}`
                    : " • 1ª vez"}
                  )
                </option>
              ))}
            </select>
          ) : (
            <input
              type="text"
              placeholder="Nome do responsável..."
              value={customFamilyName}
              onChange={(e) => setCustomFamilyName(e.target.value)}
              className="w-full h-12 px-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base"
            />
          )}
        </div>

        {/* Quantidade de Cestas + Data */}
        <div
          className={`grid gap-3 ${
            donationMode === "basket" ? "grid-cols-2" : "grid-cols-1"
          }`}
        >
          {donationMode === "basket" && (
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                Quantas Cestas
              </label>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => handleBasketsCountChange(basketsCount - 1)}
                  className="w-11 h-12 rounded-xl border border-stone-300 bg-stone-50 active:bg-stone-200 flex items-center justify-center cursor-pointer shrink-0"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  value={basketsCount}
                  onChange={(e) =>
                    handleBasketsCountChange(Number(e.target.value || 1))
                  }
                  className="w-full h-12 text-center text-base font-extrabold rounded-xl border border-stone-300 bg-stone-50 outline-none"
                />
                <button
                  type="button"
                  onClick={() => handleBasketsCountChange(basketsCount + 1)}
                  className="w-11 h-12 rounded-xl bg-emerald-700 text-white flex items-center justify-center cursor-pointer shrink-0"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-stone-700 mb-1.5">
              Data da Entrega
            </label>
            <DatePickerBR
              value={donationDate}
              onChange={(iso) => setDonationDate(iso)}
              required
            />
          </div>
        </div>

        {/* Items list */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold uppercase tracking-wider text-stone-400">
              Itens que sairão do estoque ({selectedItems.length})
            </span>
            <button
              type="button"
              onClick={() => setQuantities({})}
              className="text-xs font-semibold text-stone-500 cursor-pointer"
            >
              Zerar
            </button>
          </div>

          <div className="divide-y divide-stone-100 border border-stone-200 rounded-xl overflow-hidden">
            {products.map((p) => {
              const qty = roundQty(quantities[p.id] || 0);
              const step = p.defaultPack || 1;
              const exceeds = qty > p.stockQty + 0.0001;
              return (
                <div
                  key={p.id}
                  className={`px-3 py-2.5 flex items-center justify-between gap-2 ${
                    exceeds
                      ? "bg-red-50"
                      : qty > 0
                      ? "bg-emerald-50/40"
                      : "bg-white"
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-stone-900 truncate">
                      {p.name}
                    </p>
                    <p
                      className={`text-[11px] ${
                        exceeds
                          ? "text-red-700 font-bold"
                          : p.stockQty === 0
                          ? "text-stone-400"
                          : "text-stone-500"
                      }`}
                    >
                      Disp: {formatQty(p.stockQty, p.unit)}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setItemQty(p.id, qty - step)}
                      className="w-9 h-9 rounded-xl border border-stone-300 bg-white flex items-center justify-center text-stone-700 cursor-pointer"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <span className="min-w-[64px] text-center text-xs font-extrabold text-stone-900">
                      {formatQty(qty, p.unit)}
                    </span>
                    <button
                      type="button"
                      disabled={qty + 0.0001 >= p.stockQty}
                      onClick={() =>
                        setItemQty(p.id, Math.min(p.stockQty, qty + step))
                      }
                      className="w-9 h-9 rounded-xl bg-emerald-700 disabled:opacity-35 text-white flex items-center justify-center cursor-pointer"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <input
          type="text"
          placeholder="Observação opcional..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          className="w-full h-11 px-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base"
        />

        {overStockItems.length > 0 && (
          <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-xs text-amber-900 flex items-center gap-2 font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Os itens em vermelho estão acima do saldo em estoque. Ajuste ou
              lance entradas primeiro.
            </span>
          </div>
        )}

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
          disabled={
            saving || selectedItems.length === 0 || overStockItems.length > 0
          }
          className="w-full h-13 rounded-2xl bg-emerald-700 active:bg-emerald-800 disabled:opacity-45 text-white font-extrabold text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer"
        >
          <Check className="w-5 h-5" />
          <span>
            {saving
              ? "Dando baixa..."
              : donationMode === "loose"
              ? "Confirmar Doação Avulsa"
              : `Confirmar ${basketsCount}x ${selectedBasket?.name || "Cesta"}`}
          </span>
        </button>
      </form>

      {/* 3. Histórico de Saídas */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
        <div className="px-4 py-3.5 border-b border-stone-100">
          <h3 className="text-sm font-extrabold text-stone-900">
            Histórico de Saídas
          </h3>
        </div>

        {donations.length === 0 ? (
          <div className="p-6 text-center text-stone-400 text-xs">
            Nenhuma doação registrada ainda.
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {donations.map((d) => (
              <div key={d.id} className="p-4 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 font-bold text-xs">
                        {formatDateBR(d.donationDate)}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-bold ${
                          d.basketsCount > 0
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-sky-100 text-sky-800"
                        }`}
                      >
                        {d.basketsCount > 0
                          ? `${d.basketsCount}x ${d.basketName}`
                          : "Doação Avulsa"}
                      </span>
                    </div>
                    <p className="text-sm font-bold text-stone-900 mt-1">
                      {d.familyName}
                    </p>
                    <p className="text-[11px] text-stone-400">
                      Entregue por {d.volunteerName}
                    </p>
                  </div>

                  <button
                    onClick={() => handleDelete(d.id)}
                    className="p-2 text-stone-400 active:text-red-600 rounded-lg cursor-pointer"
                    title="Estornar doação"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                {d.notes && (
                  <p className="text-xs text-stone-500 italic">Obs: {d.notes}</p>
                )}

                <div className="flex flex-wrap gap-1.5">
                  {d.items.map((it) => (
                    <span
                      key={it.id}
                      className="text-xs bg-stone-100 text-stone-700 px-2 py-1 rounded-md"
                    >
                      <strong>{it.productName}:</strong>{" "}
                      {formatQty(it.qty, it.unit)}
                    </span>
                  ))}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal de Cadastro/Edição de Modelos de Cestas */}
      <BasketTemplateModal
        open={showBasketModal}
        products={products}
        editingBasket={editingBasket}
        onClose={() => setShowBasketModal(false)}
        onRefresh={onRefresh}
        onSaved={(savedId) => setSelectedBasketId(savedId)}
      />
    </div>
  );
}

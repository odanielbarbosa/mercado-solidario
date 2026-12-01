"use client";

import React, { useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Phone,
  ShoppingBasket,
  Search,
} from "lucide-react";
import { apiUrl, formatDateBR, type Family } from "@/types/mercado";

interface FamiliesTabProps {
  families: Family[];
  onRefresh: () => Promise<void>;
}

export default function FamiliesTab({ families, onRefresh }: FamiliesTabProps) {
  const [search, setSearch] = useState("");
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<Family | null>(null);

  const [responsibleName, setResponsibleName] = useState("");
  const [phone, setPhone] = useState("");
  const [membersCount, setMembersCount] = useState("3");
  const [notes, setNotes] = useState("");
  const [active, setActive] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function openNew() {
    setEditing(null);
    setResponsibleName("");
    setPhone("");
    setMembersCount("3");
    setNotes("");
    setActive(true);
    setError("");
    setShowModal(true);
  }

  function openEdit(f: Family) {
    setEditing(f);
    setResponsibleName(f.responsibleName);
    setPhone(f.phone);
    setMembersCount(String(f.membersCount));
    setNotes(f.notes);
    setActive(f.active);
    setError("");
    setShowModal(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch(apiUrl("/api/families"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing?.id,
          responsibleName,
          phone,
          membersCount: Number(membersCount || 1),
          notes,
          active,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao salvar família.");
      } else {
        setShowModal(false);
        await onRefresh();
      }
    } catch {
      setError("Erro de conexão.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(f: Family) {
    if (
      !window.confirm(
        `Remover o cadastro de "${f.responsibleName}"? O histórico anual de entregas permanece salvo.`
      )
    ) {
      return;
    }
    await fetch(apiUrl(`/api/families?id=${f.id}`), { method: "DELETE" });
    await onRefresh();
  }

  const filtered = families.filter(
    (f) =>
      f.responsibleName.toLowerCase().includes(search.toLowerCase()) ||
      f.notes.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-3.5">
      {/* Header + Add CTA */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-stone-900">
            Famílias ({families.length})
          </h2>
          <p className="text-xs text-stone-500">
            Beneficiários das cestas básicas
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-1.5 bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Nova Família</span>
        </button>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          placeholder="Buscar por nome ou observação..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full h-11 pl-10 pr-4 bg-white rounded-2xl border border-stone-200/80 focus:border-emerald-600 outline-none text-base"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-stone-200/80 p-8 text-center text-stone-400 text-xs">
          {families.length === 0
            ? "Toque em 'Nova Família' acima para cadastrar."
            : "Nenhuma família encontrada."}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((f) => (
            <div
              key={f.id}
              className={`bg-white rounded-2xl border p-4 shadow-xs space-y-2.5 ${
                f.active
                  ? "border-stone-200/80"
                  : "border-stone-200 opacity-60 bg-stone-50"
              }`}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-extrabold text-stone-900 text-sm">
                    {f.responsibleName}
                  </h3>
                  <p className="text-xs text-stone-500 mt-0.5">
                    {f.membersCount} pessoa(s) na casa
                  </p>
                </div>

                <div className="flex items-center gap-1">
                  <button
                    onClick={() => openEdit(f)}
                    className="w-8 h-8 rounded-xl text-stone-400 active:bg-stone-100 flex items-center justify-center cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(f)}
                    className="w-8 h-8 rounded-xl text-stone-400 active:bg-red-50 active:text-red-600 flex items-center justify-center cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              {(f.phone || f.notes) && (
                <div className="space-y-1 text-xs text-stone-600">
                  {f.phone && (
                    <a
                      href={`tel:${f.phone.replace(/\D/g, "")}`}
                      className="flex items-center gap-1.5 text-emerald-800 font-medium"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span>{f.phone}</span>
                    </a>
                  )}
                  {f.notes && (
                    <p className="text-stone-600 bg-stone-50 rounded-xl p-2.5">
                      {f.notes}
                    </p>
                  )}
                </div>
              )}

              <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 font-bold text-emerald-800">
                  <ShoppingBasket className="w-3.5 h-3.5" />
                  {f.totalBaskets} cesta(s)
                </span>
                <span className="text-stone-400">
                  Última: {formatDateBR(f.lastDonationDate)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Mobile Bottom Sheet Form */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-3.5 max-h-[90dvh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-stone-200 rounded-full mx-auto sm:hidden" />
            <h3 className="text-base font-extrabold text-stone-900">
              {editing ? "Editar Família" : "Cadastrar Família"}
            </h3>

            <form onSubmit={handleSave} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Nome do Responsável *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Maria da Silva"
                  value={responsibleName}
                  onChange={(e) => setResponsibleName(e.target.value)}
                  className="w-full h-12 px-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    WhatsApp / Fone
                  </label>
                  <input
                    type="tel"
                    inputMode="numeric"
                    placeholder="(48) 99999-9999"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full h-12 px-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-stone-700 mb-1">
                    Pessoas na casa
                  </label>
                  <input
                    type="number"
                    inputMode="numeric"
                    min="1"
                    value={membersCount}
                    onChange={(e) => setMembersCount(e.target.value)}
                    className="w-full h-12 px-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Observações
                </label>
                <textarea
                  rows={2}
                  placeholder="Crianças pequenas, restrições..."
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full p-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base"
                />
              </div>

              {editing && (
                <label className="flex items-center gap-2 text-sm text-stone-700 py-1">
                  <input
                    type="checkbox"
                    checked={active}
                    onChange={(e) => setActive(e.target.checked)}
                    className="w-4 h-4 rounded border-stone-300 text-emerald-700"
                  />
                  Família ativa para receber cestas
                </label>
              )}

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700 font-medium">
                  {error}
                </div>
              )}

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="h-12 rounded-xl bg-stone-100 text-stone-700 text-sm font-bold cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-12 rounded-xl bg-emerald-700 text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
                >
                  {saving ? "Salvando..." : "Salvar"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

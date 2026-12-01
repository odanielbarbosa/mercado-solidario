"use client";

import React, { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, Phone, UserCheck, ShieldCheck } from "lucide-react";
import { apiUrl } from "@/types/mercado";

interface UserRecord {
  id: number;
  name: string;
  phone: string;
  phoneFormatted: string;
  createdAt: string;
  lastLoginAt: string;
}

interface UsersTabProps {
  currentUserId: number;
}

function maskPhoneBR(value: string): string {
  const digits = value.replace(/\D/g, "").slice(0, 11);
  if (digits.length === 0) return "";
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export default function UsersTab({ currentUserId }: UsersTabProps) {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [editing, setEditing] = useState<UserRecord | null>(null);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function loadUsers() {
    setLoading(true);
    try {
      const res = await fetch(apiUrl("/api/volunteers"));
      if (res.ok) {
        const data = await res.json();
        setUsers(data.users || []);
      }
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadUsers();
  }, []);

  function openNew() {
    setEditing(null);
    setName("");
    setPhone("");
    setError("");
    setShowModal(true);
  }

  function openEdit(u: UserRecord) {
    setEditing(u);
    setName(u.name);
    setPhone(maskPhoneBR(u.phone));
    setError("");
    setShowModal(true);
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      const res = await fetch(apiUrl("/api/volunteers"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: editing?.id,
          name,
          phone,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Erro ao salvar usuário.");
      } else {
        setShowModal(false);
        await loadUsers();
      }
    } catch {
      setError("Erro de conexão ao salvar.");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(u: UserRecord) {
    if (
      !window.confirm(
        `Remover o acesso de "${u.name}" (${u.phoneFormatted})?`
      )
    ) {
      return;
    }
    const res = await fetch(apiUrl(`/api/volunteers?id=${u.id}`), { method: "DELETE" });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Não foi possível remover.");
    } else {
      await loadUsers();
    }
  }

  return (
    <div className="space-y-3.5">
      {/* Header */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-4 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-stone-900 flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-emerald-700" />
            Usuários ({users.length})
          </h2>
          <p className="text-xs text-stone-500">
            Quem pode entrar com Nome e Telefone
          </p>
        </div>
        <button
          onClick={openNew}
          className="inline-flex items-center gap-1.5 bg-emerald-700 active:bg-emerald-800 text-white text-xs font-bold px-3.5 py-2.5 rounded-xl cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Usuário</span>
        </button>
      </div>

      {/* Users list */}
      {loading ? (
        <div className="bg-white rounded-2xl border border-stone-200/80 p-8 text-center text-stone-400 text-xs">
          Carregando usuários...
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs divide-y divide-stone-100 overflow-hidden">
          {users.map((u) => {
            const isMe = u.id === currentUserId;
            return (
              <div
                key={u.id}
                className="px-4 py-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="text-sm font-extrabold text-stone-900 truncate">
                      {u.name}
                    </p>
                    {isMe && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                        <UserCheck className="w-3 h-3" />
                        Você
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-stone-500 flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3 text-stone-400" />
                    <span>{u.phoneFormatted}</span>
                  </p>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={() => openEdit(u)}
                    className="w-8 h-8 rounded-xl text-stone-400 active:bg-stone-100 active:text-emerald-700 flex items-center justify-center cursor-pointer"
                    title="Editar usuário"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>
                  {!isMe && (
                    <button
                      onClick={() => handleDelete(u)}
                      className="w-8 h-8 rounded-xl text-stone-400 active:bg-red-50 active:text-red-600 flex items-center justify-center cursor-pointer"
                      title="Remover acesso"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Mobile Bottom Sheet Modal */}
      {showModal && (
        <div
          className="fixed inset-0 z-50 bg-black/55 flex items-end sm:items-center justify-center"
          onClick={() => setShowModal(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-stone-200 rounded-full mx-auto sm:hidden" />
            <h3 className="text-base font-extrabold text-stone-900">
              {editing ? "Editar Usuário" : "Cadastrar Novo Usuário"}
            </h3>

            <form onSubmit={handleSave} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Primeiro Nome *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Maria"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-12 px-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-700 mb-1">
                  Telefone com DDD *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  required
                  placeholder="(48) 99800-3796"
                  value={phone}
                  onChange={(e) => setPhone(maskPhoneBR(e.target.value))}
                  className="w-full h-12 px-3.5 rounded-xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 outline-none text-base font-medium"
                />
                <p className="text-[11px] text-stone-500 mt-1">
                  A pessoa usará esse primeiro nome e telefone para entrar no aplicativo.
                </p>
              </div>

              {error && (
                <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-xs text-red-700 font-semibold">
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
                  className="h-12 rounded-xl bg-emerald-700 active:bg-emerald-800 text-white text-sm font-bold disabled:opacity-60 cursor-pointer"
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

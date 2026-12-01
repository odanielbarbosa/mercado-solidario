"use client";

import React, { useState } from "react";
import { HeartHandshake, Phone, User, ArrowRight } from "lucide-react";
import { apiUrl, type Volunteer } from "@/types/mercado";

interface LoginViewProps {
  onSuccess: (volunteer: Volunteer) => void;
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

export default function LoginView({ onSuccess }: LoginViewProps) {
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const res = await fetch(apiUrl("/api/auth"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, phone }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Não foi possível entrar.");
      } else {
        onSuccess(data.volunteer);
      }
    } catch {
      setError("Erro de conexão ao realizar login.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-dvh max-w-md mx-auto bg-gradient-to-b from-emerald-800 to-emerald-950 flex flex-col justify-between shadow-2xl">
      <div className="px-6 pt-12 pb-8 text-white text-center">
        <div className="mx-auto mb-4 w-16 h-16 rounded-3xl bg-white/15 flex items-center justify-center backdrop-blur-xs">
          <HeartHandshake className="w-9 h-9 text-emerald-100" />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight">
          Mercado Solidário
        </h1>
        <p className="text-emerald-100/90 text-sm mt-1.5">
          Controle rápido de alimentos e cestas da igreja
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white rounded-t-3xl px-6 pt-7 pb-10 space-y-5 flex-1 shadow-2xl"
      >
        <div>
          <label className="block text-sm font-bold text-stone-800 mb-1.5">
            Seu primeiro nome
          </label>
          <div className="relative">
            <User className="w-5 h-5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              required
              placeholder="Ex: Daniel"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full h-13 pl-11 pr-4 rounded-2xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none transition text-base text-stone-900 font-medium"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-bold text-stone-800 mb-1.5">
            Telefone com DDD
          </label>
          <div className="relative">
            <Phone className="w-5 h-5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="tel"
              inputMode="numeric"
              required
              placeholder="(48) 99800-3796"
              value={phone}
              onChange={(e) => setPhone(maskPhoneBR(e.target.value))}
              className="w-full h-13 pl-11 pr-4 rounded-2xl border border-stone-300 bg-stone-50 focus:bg-white focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/20 outline-none transition text-base text-stone-900 font-medium"
            />
          </div>
          <p className="text-xs text-stone-500 mt-2">
            Sem senha — basta nome e celular para identificar quem registrou cada entrada ou cesta.
          </p>
        </div>

        {error && (
          <div className="rounded-2xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700 font-medium">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full h-13 flex items-center justify-center gap-2 bg-emerald-700 active:bg-emerald-800 disabled:opacity-60 text-white text-base font-bold rounded-2xl shadow-md transition cursor-pointer mt-2"
        >
          <span>{loading ? "Entrando..." : "Entrar"}</span>
          <ArrowRight className="w-5 h-5" />
        </button>
      </form>
    </div>
  );
}

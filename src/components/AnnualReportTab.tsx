"use client";

import React, { useEffect, useState } from "react";
import {
  Download,
  Printer,
  ArrowDownToLine,
  Gift,
  ShoppingBasket,
  Users,
} from "lucide-react";
import { apiUrl, formatDateBR, formatQty, type ReportData } from "@/types/mercado";

export default function AnnualReportTab() {
  const currentYear = String(new Date().getFullYear());
  const [selectedYear, setSelectedYear] = useState(currentYear);
  const [report, setReport] = useState<ReportData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch(apiUrl(`/api/reports?year=${selectedYear}`))
      .then((r) => r.json())
      .then((data) => {
        if (active) {
          setReport(data);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [selectedYear]);

  function exportCSV() {
    if (!report) return;
    const lines: string[] = [];
    lines.push(`Relatorio Anual Mercado Solidario - Ano ${report.year}`);
    lines.push("");
    lines.push("RESUMO GERAL");
    lines.push(`Total de Entradas;${report.summary.entriesCount}`);
    lines.push(`Total de Cestas Entregues;${report.summary.basketsDonated}`);
    lines.push(`Familias Distintas Atendidas;${report.summary.familiesHelped}`);
    lines.push("");
    lines.push("MOVIMENTACAO MENSAL");
    lines.push("Mes;Entradas;Cestas Entregues");
    for (const m of report.monthly) {
      lines.push(
        `${m.label}/${report.year};${m.entriesCount};${m.basketsDonated}`
      );
    }
    lines.push("");
    lines.push("BALANCO POR ALIMENTO");
    lines.push("Alimento;Unidade;Entrou no Ano;Saiu no Ano;Saldo Atual");
    for (const p of report.productBalance) {
      lines.push(
        `${p.name};${p.unit};${p.qtyIn};${p.qtyOut};${p.currentStock}`
      );
    }
    lines.push("");
    lines.push("FAMILIAS ATENDIDAS NO ANO");
    lines.push("Familia;Entregas;Cestas Recebidas;Ultima Entrega");
    for (const f of report.familySummary) {
      lines.push(
        `${f.familyName};${f.donationsCount};${f.basketsReceived};${formatDateBR(
          f.lastDonationDate
        )}`
      );
    }

    const csvContent = "\uFEFF" + lines.join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `relatorio-mercado-solidario-${report.year}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (loading || !report) {
    return (
      <div className="bg-white rounded-2xl border border-stone-200 p-8 text-center text-stone-400 text-xs">
        Carregando balanço anual...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Year & Export Bar */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-extrabold text-stone-900">
              Balanço Anual
            </h2>
            <p className="text-xs text-stone-500">
              Fechamento completo do ano
            </p>
          </div>

          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="h-10 px-3 rounded-xl border border-stone-300 bg-stone-50 text-sm font-extrabold text-stone-900 outline-none no-print"
          >
            {report.availableYears.map((yr) => (
              <option key={yr} value={yr}>
                Ano {yr}
              </option>
            ))}
          </select>
        </div>

        <div className="grid grid-cols-2 gap-2 no-print">
          <button
            onClick={exportCSV}
            className="h-10 rounded-xl border border-stone-300 bg-stone-50 active:bg-stone-100 text-xs font-bold text-stone-800 flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Planilha CSV</span>
          </button>

          <button
            onClick={() => window.print()}
            className="h-10 rounded-xl bg-stone-900 active:bg-stone-800 text-xs font-bold text-white flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Printer className="w-4 h-4" />
            <span>Salvar PDF</span>
          </button>
        </div>
      </div>

      {/* 2x2 Mobile KPI Grid */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-2xl border border-stone-200/80 p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-emerald-700 mb-1">
            <span className="text-[11px] font-bold uppercase">Cestas Doadas</span>
            <ShoppingBasket className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-stone-900">
            {report.summary.basketsDonated}
          </p>
          <p className="text-[11px] text-stone-500">
            em {report.summary.donationsCount} entrega(s)
          </p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/80 p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-blue-700 mb-1">
            <span className="text-[11px] font-bold uppercase">Famílias</span>
            <Users className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-stone-900">
            {report.summary.familiesHelped}
          </p>
          <p className="text-[11px] text-stone-500">assistidas em {report.year}</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/80 p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-teal-700 mb-1">
            <span className="text-[11px] font-bold uppercase">Entradas</span>
            <ArrowDownToLine className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-stone-900">
            {report.summary.entriesCount}
          </p>
          <p className="text-[11px] text-stone-500">coletas registradas</p>
        </div>

        <div className="bg-white rounded-2xl border border-stone-200/80 p-3.5 shadow-xs">
          <div className="flex items-center justify-between text-amber-700 mb-1">
            <span className="text-[11px] font-bold uppercase">Cestas Hoje</span>
            <Gift className="w-4 h-4" />
          </div>
          <p className="text-2xl font-extrabold text-stone-900">
            {report.summary.possibleBasketsNow}
          </p>
          <p className="text-[11px] text-stone-500">disponíveis no saldo</p>
        </div>
      </div>

      {/* Mobile Monthly Summary */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-stone-100">
          <h3 className="text-sm font-extrabold text-stone-900">
            Resumo Mês a Mês ({report.year})
          </h3>
        </div>
        <div className="divide-y divide-stone-100">
          {report.monthly.map((m) => (
            <div
              key={m.month}
              className="px-4 py-2.5 flex items-center justify-between text-xs"
            >
              <span className="font-bold text-stone-800 w-10">{m.label}</span>
              <span className="text-stone-500">
                {m.entriesCount} entrada(s)
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-full font-bold ${
                  m.basketsDonated > 0
                    ? "bg-emerald-100 text-emerald-800"
                    : "bg-stone-100 text-stone-400"
                }`}
              >
                {m.basketsDonated} cesta(s)
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile Balance per Food */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-stone-100">
          <h3 className="text-sm font-extrabold text-stone-900">
            Balanço por Alimento ({report.year})
          </h3>
        </div>
        <div className="divide-y divide-stone-100">
          {report.productBalance.map((p) => (
            <div key={p.id} className="px-4 py-3 space-y-1">
              <div className="flex items-center justify-between">
                <span className="text-sm font-bold text-stone-900">
                  {p.name}
                </span>
                <span className="text-xs font-extrabold text-stone-900 bg-stone-100 px-2.5 py-0.5 rounded-full">
                  Saldo: {formatQty(p.currentStock, p.unit)}
                </span>
              </div>
              <div className="flex items-center gap-4 text-xs">
                <span className="text-emerald-700 font-semibold">
                  Entrou: +{formatQty(p.qtyIn, p.unit)}
                </span>
                <span className="text-amber-700 font-semibold">
                  Saiu: -{formatQty(p.qtyOut, p.unit)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Mobile Families Helped */}
      <div className="bg-white rounded-2xl border border-stone-200/80 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-stone-100">
          <h3 className="text-sm font-extrabold text-stone-900">
            Famílias Atendidas em {report.year}
          </h3>
        </div>
        {report.familySummary.length === 0 ? (
          <div className="p-6 text-center text-stone-400 text-xs">
            Nenhuma entrega registrada neste ano.
          </div>
        ) : (
          <div className="divide-y divide-stone-100">
            {report.familySummary.map((f, idx) => (
              <div
                key={idx}
                className="px-4 py-3 flex items-center justify-between gap-2"
              >
                <div>
                  <p className="text-sm font-bold text-stone-900">
                    {f.familyName}
                  </p>
                  <p className="text-xs text-stone-500">
                    {f.donationsCount} entrega(s) • Últ:{" "}
                    {formatDateBR(f.lastDonationDate)}
                  </p>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-extrabold shrink-0">
                  {f.basketsReceived} cesta(s)
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

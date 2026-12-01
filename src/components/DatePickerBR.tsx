"use client";

import React, { useEffect, useRef, useState } from "react";
import { Calendar as CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";

interface DatePickerBRProps {
  value: string; // ISO format YYYY-MM-DD
  onChange: (isoDate: string) => void;
  required?: boolean;
}

const MONTHS_PT = [
  "Janeiro",
  "Fevereiro",
  "Março",
  "Abril",
  "Maio",
  "Junho",
  "Julho",
  "Agosto",
  "Setembro",
  "Outubro",
  "Novembro",
  "Dezembro",
];

const WEEKDAYS_PT = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

export function isoToDDMMYYYY(iso: string): string {
  if (!iso) return "";
  const [y, m, d] = iso.slice(0, 10).split("-");
  if (!y || !m || !d) return iso;
  return `${d}-${m}-${y}`;
}

function parseISO(iso: string): { year: number; month: number; day: number } {
  const now = new Date();
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) {
    return {
      year: now.getFullYear(),
      month: now.getMonth(),
      day: now.getDate(),
    };
  }
  const [y, m, d] = iso.split("-").map(Number);
  return { year: y, month: m - 1, day: d };
}

function toISO(year: number, monthIndex: number, day: number): string {
  const y = String(year);
  const m = String(monthIndex + 1).padStart(2, "0");
  const d = String(day).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function maskDDMMYYYY(raw: string): string {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
  return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
}

export default function DatePickerBR({
  value,
  onChange,
  required,
}: DatePickerBRProps) {
  const parsed = parseISO(value);
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(parsed.year);
  const [viewMonth, setViewMonth] = useState(parsed.month);
  const [inputText, setInputText] = useState(isoToDDMMYYYY(value));
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setInputText(isoToDDMMYYYY(value));
    const p = parseISO(value);
    setViewYear(p.year);
    setViewMonth(p.month);
  }, [value]);

  function handleTextChange(raw: string) {
    const masked = maskDDMMYYYY(raw);
    setInputText(masked);
    if (/^\d{2}-\d{2}-\d{4}$/.test(masked)) {
      const [dd, mm, yyyy] = masked.split("-").map(Number);
      const dt = new Date(yyyy, mm - 1, dd);
      if (
        dt.getFullYear() === yyyy &&
        dt.getMonth() === mm - 1 &&
        dt.getDate() === dd
      ) {
        onChange(toISO(yyyy, mm - 1, dd));
      }
    }
  }

  function handleBlur() {
    setInputText(isoToDDMMYYYY(value));
  }

  function prevMonth() {
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else {
      setViewMonth((m) => m - 1);
    }
  }

  function nextMonth() {
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else {
      setViewMonth((m) => m + 1);
    }
  }

  const firstDayWeek = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const cells: Array<number | null> = [];
  for (let i = 0; i < firstDayWeek; i++) cells.push(null);
  for (let d = 1; d <= daysInMonth; d++) cells.push(d);

  const now = new Date();
  const todayStr = toISO(now.getFullYear(), now.getMonth(), now.getDate());

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative flex items-center">
        <input
          type="text"
          inputMode="numeric"
          required={required}
          placeholder="dd-mm-yyyy"
          value={inputText}
          onChange={(e) => handleTextChange(e.target.value)}
          onBlur={handleBlur}
          className="w-full h-12 pl-3.5 pr-12 rounded-xl border border-stone-300 focus:border-emerald-600 focus:ring-2 focus:ring-emerald-600/15 outline-none bg-stone-50 text-base text-stone-900 font-semibold"
        />
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="absolute right-1.5 w-9 h-9 flex items-center justify-center bg-emerald-50 text-emerald-800 active:bg-emerald-100 rounded-lg cursor-pointer"
          title="Abrir calendário"
        >
          <CalendarIcon className="w-5 h-5" />
        </button>
      </div>

      {/* Mobile Bottom Sheet / Modal Calendar */}
      {open && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md bg-white rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl select-none space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-1.5 bg-stone-200 rounded-full mx-auto sm:hidden mb-1" />

            {/* Header Month/Year */}
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={prevMonth}
                className="w-10 h-10 rounded-xl bg-stone-100 active:bg-stone-200 flex items-center justify-center text-stone-700 cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <span className="text-base font-bold text-stone-900">
                {MONTHS_PT[viewMonth]} {viewYear}
              </span>
              <button
                type="button"
                onClick={nextMonth}
                className="w-10 h-10 rounded-xl bg-stone-100 active:bg-stone-200 flex items-center justify-center text-stone-700 cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Weekday headers */}
            <div className="grid grid-cols-7 gap-1 text-center pt-1">
              {WEEKDAYS_PT.map((w, idx) => (
                <span
                  key={w}
                  className={`text-xs font-bold py-1 ${
                    idx === 0 ? "text-emerald-700" : "text-stone-400"
                  }`}
                >
                  {w}
                </span>
              ))}
            </div>

            {/* Days grid */}
            <div className="grid grid-cols-7 gap-1.5">
              {cells.map((day, idx) => {
                if (day === null) {
                  return <div key={`empty-${idx}`} className="h-10" />;
                }
                const cellISO = toISO(viewYear, viewMonth, day);
                const isSelected = cellISO === value;
                const isToday = cellISO === todayStr;
                const isSunday = idx % 7 === 0;

                return (
                  <button
                    key={cellISO}
                    type="button"
                    onClick={() => {
                      onChange(cellISO);
                      setOpen(false);
                    }}
                    className={`h-10 rounded-xl text-sm font-semibold transition cursor-pointer flex items-center justify-center ${
                      isSelected
                        ? "bg-emerald-700 text-white font-bold shadow-sm"
                        : isToday
                        ? "border-2 border-emerald-600 text-emerald-800 font-bold bg-emerald-50"
                        : isSunday
                        ? "text-emerald-800 bg-emerald-50/60 font-bold"
                        : "text-stone-800 active:bg-stone-100"
                    }`}
                  >
                    {day}
                  </button>
                );
              })}
            </div>

            {/* Footer shortcuts */}
            <div className="pt-3 border-t border-stone-100 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  onChange(todayStr);
                  setOpen(false);
                }}
                className="flex-1 py-2.5 rounded-xl bg-emerald-50 text-emerald-800 text-sm font-bold cursor-pointer"
              >
                Hoje ({isoToDDMMYYYY(todayStr)})
              </button>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="px-5 py-2.5 rounded-xl bg-stone-100 text-stone-700 text-sm font-semibold cursor-pointer"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

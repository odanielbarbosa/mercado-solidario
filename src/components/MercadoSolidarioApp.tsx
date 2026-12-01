"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  HeartHandshake,
  Package,
  ArrowDownToLine,
  Gift,
  Users,
  BarChart3,
  UserCog,
  LogOut,
} from "lucide-react";
import LoginView from "./LoginView";
import StockAndBasketTab from "./StockAndBasketTab";
import SundayEntryTab from "./SundayEntryTab";
import BasketDonationTab from "./BasketDonationTab";
import FamiliesTab from "./FamiliesTab";
import AnnualReportTab from "./AnnualReportTab";
import UsersTab from "./UsersTab";
import {
  apiUrl,
  type BasketDonation,
  type BasketTemplate,
  type Family,
  type Product,
  type StockEntry,
  type Volunteer,
} from "@/types/mercado";

type TabId =
  | "entradas"
  | "estoque"
  | "saidas"
  | "familias"
  | "relatorio"
  | "usuarios";

interface MercadoSolidarioAppProps {
  initialVolunteer: Volunteer | null;
}

export default function MercadoSolidarioApp({
  initialVolunteer,
}: MercadoSolidarioAppProps) {
  const [volunteer, setVolunteer] = useState<Volunteer | null>(initialVolunteer);
  const [activeTab, setActiveTab] = useState<TabId>("entradas");

  const [products, setProducts] = useState<Product[]>([]);
  const [baskets, setBaskets] = useState<BasketTemplate[]>([]);
  const [entries, setEntries] = useState<StockEntry[]>([]);
  const [donations, setDonations] = useState<BasketDonation[]>([]);
  const [families, setFamilies] = useState<Family[]>([]);

  const loadAllData = useCallback(async () => {
    const [prodRes, baskRes, entRes, donRes, famRes] = await Promise.all([
      fetch(apiUrl("/api/products")),
      fetch(apiUrl("/api/baskets")),
      fetch(apiUrl("/api/entries")),
      fetch(apiUrl("/api/donations")),
      fetch(apiUrl("/api/families")),
    ]);

    if (prodRes.ok) {
      const pData = await prodRes.json();
      setProducts(pData.products || []);
    }
    if (baskRes.ok) {
      const bData = await baskRes.json();
      setBaskets(bData.baskets || []);
    }
    if (entRes.ok) {
      const eData = await entRes.json();
      setEntries(eData.entries || []);
    }
    if (donRes.ok) {
      const dData = await donRes.json();
      setDonations(dData.donations || []);
    }
    if (famRes.ok) {
      const fData = await famRes.json();
      setFamilies(fData.families || []);
    }
  }, []);

  useEffect(() => {
    if (volunteer) {
      loadAllData();
    }
  }, [volunteer, loadAllData]);

  async function handleLogout() {
    await fetch(apiUrl("/api/auth"), { method: "DELETE" });
    setVolunteer(null);
  }

  if (!volunteer) {
    return <LoginView onSuccess={(v) => setVolunteer(v)} />;
  }

  const tabs: Array<{
    id: TabId;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [
    {
      id: "entradas",
      label: "Entradas",
      icon: ArrowDownToLine,
    },
    {
      id: "estoque",
      label: "Estoque",
      icon: Package,
    },
    {
      id: "saidas",
      label: "Cestas",
      icon: Gift,
    },
    {
      id: "familias",
      label: "Famílias",
      icon: Users,
    },
    {
      id: "relatorio",
      label: "Relatório",
      icon: BarChart3,
    },
    {
      id: "usuarios",
      label: "Usuários",
      icon: UserCog,
    },
  ];

  return (
    <div className="min-h-dvh max-w-md mx-auto bg-stone-100 flex flex-col shadow-xl relative">
      {/* Compact Mobile App Top Bar */}
      <header className="bg-emerald-800 text-white sticky top-0 z-30 px-4 py-3 flex items-center justify-between shadow-xs no-print">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
            <HeartHandshake className="w-5 h-5 text-emerald-100" />
          </div>
          <div className="min-w-0">
            <h1 className="font-extrabold text-base leading-tight truncate">
              Mercado Solidário
            </h1>
            <p className="text-[11px] text-emerald-200 leading-tight truncate">
              Olá, {volunteer.name}
            </p>
          </div>
        </div>

        <button
          onClick={handleLogout}
          className="inline-flex items-center gap-1 text-xs font-semibold bg-white/15 active:bg-white/25 px-3 py-2 rounded-xl transition cursor-pointer shrink-0"
          title="Trocar voluntário"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Sair</span>
        </button>
      </header>

      {/* Scrollable Mobile Content Area */}
      <main className="flex-1 px-3.5 pt-3.5 pb-24">
        {activeTab === "entradas" && (
          <SundayEntryTab
            products={products}
            entries={entries}
            onRefresh={loadAllData}
          />
        )}

        {activeTab === "estoque" && (
          <StockAndBasketTab
            products={products}
            baskets={baskets}
            onRefresh={loadAllData}
          />
        )}

        {activeTab === "saidas" && (
          <BasketDonationTab
            products={products}
            baskets={baskets}
            families={families}
            donations={donations}
            onRefresh={loadAllData}
            onGoToFamilies={() => setActiveTab("familias")}
          />
        )}

        {activeTab === "familias" && (
          <FamiliesTab families={families} onRefresh={loadAllData} />
        )}

        {activeTab === "relatorio" && <AnnualReportTab />}

        {activeTab === "usuarios" && (
          <UsersTab currentUserId={volunteer.id} />
        )}
      </main>

      {/* Fixed Bottom App Tab Bar */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-md bg-white/95 backdrop-blur-md border-t border-stone-200 z-30 no-print pb-[env(safe-area-inset-bottom)]">
        <div className="grid grid-cols-6 h-16">
          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 text-[10px] transition cursor-pointer relative ${
                  isActive
                    ? "text-emerald-800 font-extrabold"
                    : "text-stone-400 font-medium active:text-stone-700"
                }`}
              >
                {isActive && (
                  <span className="absolute top-0 w-8 h-0.5 rounded-full bg-emerald-700" />
                )}
                <Icon
                  className={`w-5 h-5 ${
                    isActive ? "text-emerald-700" : "text-stone-400"
                  }`}
                />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

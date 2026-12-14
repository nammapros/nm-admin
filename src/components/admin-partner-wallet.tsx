"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { ArrowDownLeft, ArrowUpRight, RefreshCw, Wallet } from "lucide-react";
import { api } from "../lib/api";

type WalletTransaction = {
  id: string;
  kind: string;
  amount_paise: number;
  balance_after_paise: number;
  created_at: string;
  note: string;
  job: { booking_reference: string; service: string } | null;
};

type WalletData = {
  balance_paise: number;
  lead_charge_paise: number;
  low_balance_paise: number;
  transactions: WalletTransaction[];
};

type AdjustmentType = "cash" | "credit" | "debit";

const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const money = (paise: number) => inr.format(paise / 100);

function parsePaise(value: string): number | null {
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(value.trim());
  if (!match) return null;
  const paise = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return Number.isSafeInteger(paise) && paise >= 100 && paise <= 10_000_000 ? paise : null;
}

function transactionLabel(tx: WalletTransaction): string {
  if (tx.kind === "ADJUSTMENT" && tx.note.startsWith("Cash received")) return "Cash credit";
  if (tx.kind === "ADJUSTMENT") return tx.amount_paise < 0 ? "Manual deduction" : "Manual credit";
  return ({ RECHARGE: "Online recharge", JOINING_FEE: "Joining fee", LEAD: "Lead charge", REFUND: "Refund" } as Record<string, string>)[tx.kind] ?? tx.kind;
}

export function AdminPartnerWallet({ technicianId, partnerName, canAdjust }: {
  technicianId: string;
  partnerName: string;
  canAdjust: boolean;
}) {
  const [wallet, setWallet] = useState<WalletData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [type, setType] = useState<AdjustmentType>("cash");
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const [reason, setReason] = useState("");
  const endpoint = `/admin/technicians/${technicianId}/wallet/`;

  const refresh = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setWallet(await api<WalletData>(endpoint));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load the partner wallet.");
    } finally {
      setLoading(false);
    }
  }, [endpoint]);

  useEffect(() => { void refresh(); }, [refresh]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const paise = parsePaise(amount);
    if (paise === null) {
      setError("Enter an amount from ₹1 to ₹1,00,000, with at most two decimal places.");
      return;
    }
    const explanation = reason.trim();
    if (!explanation) {
      setError("Enter a reason or cash receipt note for the ledger.");
      return;
    }
    const signedPaise = type === "debit" ? -paise : paise;
    const prefix = type === "cash" ? "Cash received" : type === "debit" ? "Manual deduction" : "Manual credit";
    const note = `${prefix}${reference.trim() ? ` · Ref ${reference.trim()}` : ""}: ${explanation}`;
    if (note.length > 200) {
      setError("Shorten the reference or reason to fit the 200-character ledger note.");
      return;
    }
    if (!window.confirm(`${prefix} ${money(paise)} for ${partnerName}? This will be recorded in the wallet ledger.`)) return;

    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await api<WalletData>(endpoint, "POST", { kind: "ADJUSTMENT", amount_paise: signedPaise, note });
      setWallet(updated);
      setAmount("");
      setReference("");
      setReason("");
      setNotice(`${prefix} recorded. New balance: ${money(updated.balance_paise)}.`);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update the wallet.");
    } finally {
      setSaving(false);
    }
  };

  return <div className="space-y-5">
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-wide text-slate-500"><Wallet className="h-4 w-4 text-teal-700" /> Partner wallet</p>
          <p className="mt-2 text-3xl font-bold tabular-nums text-slate-900" aria-live="polite">{wallet ? money(wallet.balance_paise) : loading ? "Loading…" : "—"}</p>
          <p className="mt-1 text-xs text-slate-500">Current available balance for {partnerName}</p>
        </div>
        <button type="button" onClick={() => void refresh()} disabled={loading || saving} className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50"><RefreshCw className="h-3.5 w-3.5" /> Refresh</button>
      </div>
      {wallet && <div className="mt-5 flex flex-wrap gap-3 border-t border-slate-100 pt-4 text-xs text-slate-600">
        <span>Lead charge: <strong className="text-slate-900">{money(wallet.lead_charge_paise)}</strong></span>
        <span>Low balance threshold: <strong className="text-slate-900">{money(wallet.low_balance_paise)}</strong></span>
      </div>}
    </section>

    {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">{error}</p>}
    {notice && <p role="status" className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">{notice}</p>}

    {canAdjust && <form onSubmit={submit} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div>
        <h2 className="text-base font-bold text-slate-900">Add or deduct wallet funds</h2>
        <p className="mt-1 text-xs text-slate-600">Cash credits, corrections and deductions appear in the partner’s wallet history. A deduction cannot exceed the available balance.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="text-xs font-semibold text-slate-700">Action
          <select value={type} onChange={(e) => setType(e.target.value as AdjustmentType)} className="mt-1 block h-10 w-full rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900">
            <option value="cash">Add cash received</option>
            <option value="credit">Add manual credit</option>
            <option value="debit">Deduct amount</option>
          </select>
        </label>
        <label className="text-xs font-semibold text-slate-700">Amount (₹)
          <input required inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="e.g. 500.00" className="mt-1 block h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900" />
        </label>
        <label className="text-xs font-semibold text-slate-700">{type === "cash" ? "Cash receipt reference (optional)" : "Reference (optional)"}
          <input maxLength={60} value={reference} onChange={(e) => setReference(e.target.value)} placeholder="Receipt or transaction number" className="mt-1 block h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900" />
        </label>
        <label className="text-xs font-semibold text-slate-700">Reason / note
          <input required maxLength={150} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Why this amount is being recorded" className="mt-1 block h-10 w-full rounded-md border border-slate-300 px-3 text-sm text-slate-900" />
        </label>
      </div>
      <button type="submit" disabled={saving || loading || !wallet} className="inline-flex items-center gap-2 rounded-md bg-teal-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-teal-800 disabled:opacity-50">
        {type === "debit" ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
        {saving ? "Saving…" : type === "debit" ? "Deduct from wallet" : "Add to wallet"}
      </button>
    </form>}

    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 px-5 py-4"><h2 className="text-base font-bold text-slate-900">Transaction history</h2><p className="mt-1 text-xs text-slate-500">Most recent 200 entries, including online recharges and lead charges.</p></div>
      {loading && !wallet ? <p className="p-5 text-sm text-slate-500">Loading transactions…</p>
        : wallet?.transactions.length ? <div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-xs">
          <thead className="bg-slate-50 text-slate-600"><tr><th className="px-5 py-3">Date</th><th className="px-4 py-3">Type</th><th className="px-4 py-3">Details</th><th className="px-4 py-3 text-right">Change</th><th className="px-5 py-3 text-right">Balance</th></tr></thead>
          <tbody className="divide-y divide-slate-100">{wallet.transactions.map((tx) => <tr key={tx.id}>
            <td className="whitespace-nowrap px-5 py-3 text-slate-600">{new Date(tx.created_at).toLocaleString("en-IN")}</td>
            <td className="px-4 py-3 font-semibold text-slate-800">{transactionLabel(tx)}</td>
            <td className="max-w-xs px-4 py-3 text-slate-600">{tx.note || tx.job?.booking_reference || "—"}{tx.job && <span className="block text-slate-500">{tx.job.service} · {tx.job.booking_reference}</span>}</td>
            <td className={`whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums ${tx.amount_paise < 0 ? "text-red-700" : "text-emerald-700"}`}>{tx.amount_paise > 0 ? "+" : "−"}{money(Math.abs(tx.amount_paise))}</td>
            <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums text-slate-900">{money(tx.balance_after_paise)}</td>
          </tr>)}</tbody>
        </table></div>
        : <p className="p-5 text-sm text-slate-500">No wallet transactions yet.</p>}
    </section>
  </div>;
}

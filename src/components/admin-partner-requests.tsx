"use client";

import React, { useCallback, useEffect, useState } from "react";
import { api } from "../lib/api";

type PendingSkill = { id: string; code: string; requested_at: string };
type PendingZone = { id: string; name: string; postal_code: string; city: string };
type PartnerRequest = {
  id: string; display_name: string; partner_code: string; phone_e164: string; city: string;
  skills: PendingSkill[]; zones: PendingZone[];
};

/** "WATER_TANK_CLEANING_SPECIALIST" → "Water tank cleaning" */
function serviceName(code: string) {
  const text = code.replace(/_SPECIALIST$/, "").toLowerCase().split("_").filter(Boolean).join(" ");
  return text.replace(/\b(ac|tv|cctv)\b/g, (w) => w.toUpperCase()).replace(/^./, (c) => c.toUpperCase());
}

/**
 * Active partners who asked, from the Partner app, to add services or work areas. Approving a service verifies it;
 * approving an area assigns it. Only then does the partner receive jobs for it.
 */
export function PartnerRequestsManager() {
  const [rows, setRows] = useState<PartnerRequest[] | null>(null);
  const [busy, setBusy] = useState("");
  const [err, setErr] = useState("");
  const load = useCallback(async () => {
    try {
      setRows((await api<{ requests: PartnerRequest[] }>("/technicians/admin/partner-requests/")).requests ?? []);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not load requests.");
      setRows([]);
    }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const decide = async (partner: PartnerRequest, kind: "skill" | "zone", id: string, action: "approve" | "decline", label: string) => {
    if (action === "decline" && !window.confirm(`Decline ${label} for ${partner.display_name}?`)) return;
    setBusy(`${kind}:${id}`);
    setErr("");
    try {
      await api(`/technicians/admin/partner-requests/${partner.id}/`, "POST", { kind, id, action });
      await load();
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Could not update the request.");
    } finally {
      setBusy("");
    }
  };

  const item = (partner: PartnerRequest, kind: "skill" | "zone", id: string, label: string, sub: string) => (
    <li key={`${kind}:${id}`} className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 px-3 py-2">
      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${kind === "skill" ? "bg-violet-100 text-violet-800" : "bg-sky-100 text-sky-800"}`}>
        {kind === "skill" ? "Service" : "Area"}
      </span>
      <span className="font-semibold text-slate-900">{label}</span>
      <span className="text-slate-500">{sub}</span>
      <span className="ml-auto flex gap-1.5">
        <button disabled={!!busy} onClick={() => decide(partner, kind, id, "approve", label)}
          className="rounded bg-emerald-700 px-2.5 py-1 font-bold text-white disabled:opacity-50">
          {busy === `${kind}:${id}` ? "…" : "Approve"}
        </button>
        <button disabled={!!busy} onClick={() => decide(partner, kind, id, "decline", label)}
          className="rounded border border-slate-300 px-2.5 py-1 font-semibold disabled:opacity-50">Decline</button>
      </span>
    </li>
  );

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-1 flex items-center justify-between gap-3">
        <h2 className="text-base font-bold text-slate-900">Partner service &amp; area requests</h2>
        <button onClick={() => void load()} className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold">Refresh</button>
      </div>
      <p className="mb-4 text-xs text-slate-500">
        Partners add services and work areas from Profile in the Partner app. They get jobs for them only after you approve.
        Check the partner&apos;s experience before approving a new service.
      </p>
      {err && <div role="alert" className="mb-3 rounded-lg bg-red-50 p-3 text-xs text-red-800">{err}</div>}
      {rows === null ? <p className="text-xs text-slate-400">Loading…</p> : rows.length === 0 ? (
        <p className="rounded-lg bg-slate-50 p-6 text-center text-xs text-slate-400">No pending requests.</p>
      ) : (
        <div className="space-y-4">
          {rows.map((p) => (
            <article key={p.id} className="rounded-xl border border-slate-200 p-4 text-xs">
              <header className="mb-3 flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <a href={`/technicians/${p.id}`} className="text-sm font-bold text-slate-900 hover:underline">{p.display_name || "Partner"}</a>
                <span className="text-slate-500">{p.partner_code}</span>
                <span className="text-slate-500">{p.phone_e164}</span>
                <span className="text-slate-500">{p.city}</span>
              </header>
              <ul className="space-y-2">
                {p.skills.map((s) => item(p, "skill", s.id, serviceName(s.code),
                  `requested ${new Date(s.requested_at).toLocaleDateString("en-IN")}`))}
                {p.zones.map((z) => item(p, "zone", z.id, z.name, `${z.postal_code} · ${z.city}`))}
              </ul>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}

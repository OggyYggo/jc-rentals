"use client";

import { EntityHistory } from "@/components/admin/audit/EntityHistory";
import { DocumentLink } from "@/components/admin/audit/DocumentLink";

import { runWithAlerts } from "@/lib/alerts/run";
import { friendlyError } from "@/lib/alerts/errors";
import { toastSuccess } from "@/lib/alerts/toast";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AdminFilterChips, AdminStatus, adminManilaDate, mobileAction } from "@/components/admin/ui";
import { approveOwnerApplication, updateOwnerApplication } from "@/app/admin/owner-applications/actions";
import { Dialog, DialogPanel } from "@/components/ui/dialog";
import { Spinner } from "@/components/loading/Spinner";
import { missingOwnerDocuments, ownerDocumentKinds, ownerDocumentLabels, type OwnerDocument } from "@/lib/owner-application-documents";

export type OwnerApplication = {
  id: string;
  photoCount: number;
  hasPaymentQr: boolean;
  documents: Record<OwnerDocument, boolean>;
  full_name: string;
  business_name: string;
  email: string;
  phone: string;
  car_make: string;
  car_model: string;
  car_year: number | null;
  vehicle_type?: "car" | "motorcycle";
  car_type?: string | null;
  engine_cc?: number | null;
  helmets_included?: number | null;
  message: string;
  plate_number?: string | null;
  seats?: number | null;
  transmission?: string | null;
  offers_self_drive?: boolean;
  offers_with_driver?: boolean;
  daily_rate_self_drive?: number | null;
  daily_rate_with_driver?: number | null;
  admin_note?: string | null;
  preferred_plan?: string | null;
  status: string;
  created_at: string;
};

export function OwnerApplications({ rows }: { rows: OwnerApplication[] }) {
  const router = useRouter();
  const [busyId, setBusyId] = useState("");
  const [statusFilter, setStatusFilter] = useState("pending");
  const [planFilter, setPlanFilter] = useState("all");
  const [exception, setException] = useState<{ row: OwnerApplication; missing: OwnerDocument[]; error?: string } | null>(null);
  const filteredRows = rows.filter((row) => planFilter === "all" || (planFilter === "paid" ? Boolean(row.preferred_plan && row.preferred_plan !== "starter") : (row.preferred_plan ?? "starter") === planFilter));

  async function approve(row: OwnerApplication, missing: OwnerDocument[]) {
    if (missing.length) {
      setException({ row, missing });
      return;
    }
    const result = await runWithAlerts({
      confirm: {
        title: "Approve this application?",
        text: `This creates an owner account or updates an existing one. New account holders receive an invite at ${row.email}.`,
        confirmText: "Approve application",
      },
      setPending: pending => setBusyId(pending ? row.id : ""),
      run: async () => {
        const result = await approveOwnerApplication(row.id);
        if (!result.ok && !result.missingDocuments?.length) throw new Error(result.error);
        return result;
      },
    });
    if (!result.ok) return;
    if (result.data.missingDocuments?.length) setException({ row, missing: result.data.missingDocuments, error: result.data.error });
    else {
      router.refresh();
      void toastSuccess("Application approved");
    }
  }

  function review(row: OwnerApplication, status: "needs_changes" | "rejected") {
    const reject = status === "rejected";
    return runWithAlerts({
      reason: {
        title: reject ? "Reject this application?" : "Request application changes?",
        label: "Note shown to the applicant",
        confirmText: reject ? "Reject application" : "Request changes",
      },
      setPending: (pending) => setBusyId(pending ? row.id : ""),
      run: async (reason) => {
        const result = await updateOwnerApplication(row.id, status, reason);
        if (!result.ok) throw new Error(result.error);
      },
      success: reject ? "Application rejected" : "Changes requested",
      refresh: router.refresh,
    });
  }

  if (!rows.length) return <p className="rounded-xl border border-[#e7ecf3] bg-white p-8 text-center text-sm text-[#718096]">No vehicle listing applications yet.</p>;

  return <div className="space-y-4">
    <label className="flex items-center gap-3 text-sm font-medium text-[#53637a]">Filter applications<select value={planFilter} onChange={(event) => setPlanFilter(event.target.value)} className="h-10 rounded-lg border border-[#dfe6ef] bg-white px-3 text-sm"><option value="all">All plans</option><option value="paid">Wants a paid plan</option><option value="starter">Starter</option></select></label>
    <div className="lg:hidden"><AdminFilterChips label="Application status" value={statusFilter} onChange={setStatusFilter}
      options={[["pending", "New"], ["needs_changes", "Needs correction"], ["approved", "Approved"], ["rejected", "Rejected"]].map(([value, label]) => ({ value, label, count: filteredRows.filter(row => row.status === value).length }))}/></div>
    {!filteredRows.some(row => row.status === statusFilter) && <p className="rounded-xl border bg-white p-4 text-sm lg:hidden">No applications match this filter.</p>}
    {filteredRows.map((row) => {
      const missing = missingOwnerDocuments(row.documents);
      return <article id={`record-${row.id}`} key={row.id} className={`rounded-xl border border-[#e7ecf3] bg-white p-5 ${row.status === statusFilter ? "" : "max-lg:hidden"}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="font-semibold text-[#33445b]">{row.business_name} <span className="ml-2 rounded-full bg-[#edf4ff] px-2 py-1 text-[10px] capitalize text-[#315fae]">{row.vehicle_type ?? "car"}</span></h2><p className="mt-1 text-sm text-[#65738a]">{row.full_name} · {row.car_year ? `${row.car_year} ` : ""}{row.car_make} {row.car_model}</p></div>
        <div className="flex items-center gap-2"><span className="rounded-full bg-[#edf4ff] px-2.5 py-1 text-xs font-semibold text-[#315fae]">Wants {(row.preferred_plan ?? "starter").replace(/^./, (letter) => letter.toUpperCase())}</span><AdminStatus status={row.status}/></div>
      </div>
      <section id={`documents-${row.id}`} aria-labelledby={`documents-title-${row.id}`} className="mt-4 scroll-mt-24 rounded-xl border border-[#D6E6F7] bg-[#F7FBFF] px-3 py-2">
        <h3 id={`documents-title-${row.id}`} className="py-1 font-heading text-sm font-semibold text-[#0F2342]">Documents</h3>
        <ul className="divide-y divide-[#D6E6F7] text-[13px]">
          {ownerDocumentKinds.map(kind => {
            const label = ownerDocumentLabels[kind];
            const uploaded = row.documents[kind];
            return <li key={kind} className="flex min-h-11 items-center gap-2">
              <span className="min-w-0 flex-1 font-medium">{label}</span>
              <span className={`shrink-0 rounded-full px-2 py-1 font-semibold ${uploaded ? "bg-[#E3F7EA] text-[#12703A]" : "bg-[#FFF2D6] text-[#8A5A00]"}`}>{uploaded ? "Uploaded" : "Not provided"}</span>
              {uploaded && <DocumentLink entity="application" id={row.id} kind={kind} label={`View ${label}`}>View</DocumentLink>}
            </li>;
          })}
          {[{label:"Vehicle photos",uploaded:row.photoCount>0,detail:row.photoCount?`Uploaded (${row.photoCount})`:"Not provided"},{label:"Payment QR",uploaded:row.hasPaymentQr,detail:row.hasPaymentQr?"Uploaded":"Not provided"}].map(item=><li key={item.label} className="flex min-h-11 items-center gap-2"><span className="min-w-0 flex-1 font-medium">{item.label}</span><span className={`shrink-0 rounded-full px-2 py-1 font-semibold ${item.uploaded?"bg-[#E3F7EA] text-[#12703A]":"bg-[#FFF2D6] text-[#8A5A00]"}`}>{item.detail}</span></li>)}
        </ul>
        {row.status === "pending" && missing.length > 0 && <p className="mt-2 rounded-lg bg-[#FFF2D6] p-2 text-[13px] text-[#8A5A00]">{missing.length} {missing.length === 1 ? "document is" : "documents are"} missing. You can still approve, but you will be asked to confirm.</p>}
      </section>
      <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#53637a]"><a href={`mailto:${row.email}`} className="text-[#4568bd] hover:underline">{row.email}</a><a href={`tel:${row.phone}`} className="text-[#4568bd] hover:underline">{row.phone}</a></div>
      <p className="mt-3 text-xs text-[#68778c]">Plate {row.plate_number || "—"} · {row.seats || "—"} {row.vehicle_type === "motorcycle" ? "passengers" : "seats"} · {row.transmission || "Transmission not specified"}{row.engine_cc ? ` · ${row.engine_cc} cc` : ""}{row.helmets_included ? ` · ${row.helmets_included} helmets` : ""}</p>
      <p className="mt-1 text-xs text-[#68778c]">{row.offers_self_drive ? `Self-drive ₱${Number(row.daily_rate_self_drive).toLocaleString()}/day` : ""}{row.offers_self_drive && row.offers_with_driver ? " · " : ""}{row.offers_with_driver ? `With driver ₱${Number(row.daily_rate_with_driver).toLocaleString()}/day` : ""}</p>
      {row.message && <p className="mt-4 whitespace-pre-wrap rounded-lg bg-[#f7f9fc] p-3 text-sm leading-6 text-[#53637a]">{row.message}</p>}
      {row.admin_note && <p className="mt-3 whitespace-pre-wrap rounded-lg bg-amber-50 p-3 text-sm text-amber-900">Review note: {row.admin_note}</p>}
      <p className="mt-3 text-xs text-[#8b97a8]">Submitted <span className="lg:hidden">{adminManilaDate(row.created_at)}</span><span className="hidden lg:inline">{new Date(row.created_at).toLocaleString("en-PH")}</span></p>
      <div className="mt-3 flex flex-wrap gap-2 lg:hidden">
        {([["OR/CR", row.documents.registration ? "yes" : "no"], ["Photos", row.photoCount >= 3 ? "yes" : row.photoCount ? "partial" : "no"], ["ID", row.documents.id ? "yes" : row.documents.license ? "partial" : "no"]]).map(([label, state]) => <span key={label} className={`rounded-full px-2 py-1 text-[13px] ${state === "yes" ? "bg-[#E3F7EA] text-[#12703A]" : state === "partial" ? "bg-[#FFF2D6] text-[#8A5A00]" : "bg-[#FDE8E8] text-[#A12A2A]"}`}>{label} {state === "yes" ? "✓" : state === "partial" ? "Partial" : "✕"}</span>)}
      </div>
      <a href={`#documents-${row.id}`} className={mobileAction + " mt-3 lg:hidden!"}>Review</a>
      {row.status === "pending" && <div className="mt-4 flex flex-wrap gap-2"><button disabled={busyId === row.id} onClick={() => void approve(row, missing)} className="min-h-11 rounded-lg bg-[#12703A] px-3 py-2 text-sm font-medium text-white disabled:opacity-60">{busyId === row.id ? "Working…" : "Approve and invite"}</button><button disabled={busyId === row.id} onClick={() => review(row, "needs_changes")} className="min-h-11 rounded-lg border border-amber-200 px-3 py-2 text-sm font-medium text-amber-800 disabled:opacity-60"><span className="lg:hidden">Request fix</span><span className="hidden lg:inline">Request changes</span></button><button disabled={busyId === row.id} onClick={() => review(row, "rejected")} className="min-h-11 rounded-lg border border-red-200 px-3 py-2 text-sm font-medium text-red-700 disabled:opacity-60">Reject</button></div>}
      <EntityHistory entity="application" id={row.id}/>
    </article>;
    })}
    {exception && <MissingDocumentsDialog row={exception.row} initialMissing={exception.missing} initialError={exception.error} onClose={() => setException(null)} onApproved={() => {
      setException(null);
      router.refresh();
      void toastSuccess("Application approved");
    }} />}
  </div>;
}

function MissingDocumentsDialog({ row, initialMissing, initialError, onClose, onApproved }: {
  row: OwnerApplication; initialMissing: OwnerDocument[]; initialError?: string; onClose: () => void; onApproved: () => void;
}) {
  const [missing, setMissing] = useState(initialMissing);
  const [checked, setChecked] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(initialError ?? "");
  const submitting = useRef(false);
  const checkbox = useRef<HTMLInputElement>(null);

  async function submit() {
    if (submitting.current || !checked) return;
    submitting.current = true;
    setPending(true);
    setError("");
    try {
      const result = await approveOwnerApplication(row.id, { acknowledgeMissingDocuments: checked });
      if (result.ok) return onApproved();
      if (result.missingDocuments?.length) {
        setMissing(result.missingDocuments);
        setChecked(false);
        setError(result.error);
      } else setError(friendlyError(new Error(result.error)).text);
    } catch (cause) {
      setError(friendlyError(cause).text);
    } finally {
      submitting.current = false;
      setPending(false);
    }
  }

  return <Dialog.Root open onOpenChange={open => { if (!open && !submitting.current) onClose(); }}>
    <DialogPanel initialFocus={checkbox} className="z-[90] space-y-4 font-body text-sm max-sm:inset-x-0! max-sm:top-auto! max-sm:bottom-0 max-sm:w-full! max-sm:translate-x-0! max-sm:translate-y-0! max-sm:rounded-b-none! max-sm:pb-[max(1.25rem,env(safe-area-inset-bottom))] motion-safe:transition-[opacity,scale] motion-safe:duration-250 motion-safe:ease-[cubic-bezier(.22,1,.36,1)] data-[starting-style]:opacity-0 motion-safe:data-[starting-style]:scale-[0.96]">
      <Dialog.Title className="font-heading text-xl font-bold text-[#0F2342]">Approve with missing documents?</Dialog.Title>
      <div className="rounded-xl bg-[#FFF2D6] p-3 text-[#8A5A00]">
        <p className="font-semibold">Missing documents</p>
        <ul className="mt-1 list-disc pl-5">{missing.map(kind => <li key={kind}>{ownerDocumentLabels[kind]}</li>)}</ul>
      </div>
      <Dialog.Description className="break-words">This creates the owner account and sends the invite to {row.email}.</Dialog.Description>
      <form className="space-y-4" aria-busy={pending} onSubmit={event => { event.preventDefault(); void submit(); }}>
        <label className="flex min-h-11 items-start gap-3 rounded-lg border border-[#D6E6F7] p-3 font-medium text-[#0F2342]">
          <input ref={checkbox} type="checkbox" required checked={checked} disabled={pending} onChange={event => setChecked(event.target.checked)} className="size-7 shrink-0 accent-[#0A47B1]" />
          <span>I checked this owner another way (for example, I know them personally).</span>
        </label>
        {error && <p role="alert" className="rounded-lg bg-[#FFF2D6] p-3 text-[#8A5A00]">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <Dialog.Close type="button" disabled={pending} className="min-h-11 rounded-lg border border-[#D6E6F7] px-4 font-semibold text-[#0A47B1] disabled:opacity-60">Cancel</Dialog.Close>
          <button type="submit" disabled={!checked || pending} className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#0A47B1] px-4 font-semibold text-white disabled:opacity-55">
            {pending && <Spinner className="size-4" />}{pending ? "Approving…" : "Approve anyway"}
          </button>
        </div>
      </form>
    </DialogPanel>
  </Dialog.Root>;
}

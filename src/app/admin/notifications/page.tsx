"use client";
import React, { useState } from "react";
import Link from "next/link";
import toast from "react-hot-toast";
import { Building2, CheckCircle2, Smartphone, TriangleAlert, UserRound, Wrench, XCircle } from "lucide-react";
import { MdWhatsapp } from "react-icons/md";
import { Button } from "@/components/ui/button";
import { Chips, EmptyState, ListSkeleton, PageTitle, Pager, Panel, RowList, SearchBox } from "@/components/custom/admin/ui";
import { useApi, useSave } from "@/components/custom/data/useApi";
import { usePagedSearch } from "@/components/custom/data/usePagedSearch";
import { useAdmin } from "@/components/custom/admin/AdminContext";
import type { NotificationItem, NotificationList, TemplateInfo } from "@/lib/domain/notifications";

type Status = "ALL" | "FAILED" | "SKIPPED" | "SENT";
type Who = "ALL" | NotificationItem["recipient"];
type Tab = "log" | "templates";

const STATUS_STYLE: Record<NotificationItem["status"], { label: string; badge: string; Icon: React.ElementType }> = {
  SENT: { label: "Sent", badge: "bg-emerald-100 text-emerald-800", Icon: CheckCircle2 },
  FAILED: { label: "Failed", badge: "bg-red-100 text-red-800", Icon: XCircle },
  SKIPPED: { label: "Not sent", badge: "bg-amber-100 text-amber-800", Icon: TriangleAlert },
};

const WHO_ICON: Record<NotificationItem["recipient"], React.ElementType> = { customer: UserRound, technician: Wrench, admin: Building2 };

const WHO_LABEL: Record<NotificationItem["recipient"], string> = { customer: "Customer", technician: "Technician", admin: "Office" };

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

export default function NotificationsPage() {
  const { me } = useAdmin();
  const [tab, setTab] = useState<Tab>("log");
  const [status, setStatus] = useState<Status>("ALL");
  const [who, setWho] = useState<Who>("ALL");
  const { query, setQuery, search: q, page, setPage } = usePagedSearch(350);

  const params = new URLSearchParams({ page: String(page) });
  if (status !== "ALL") params.set("status", status);
  if (who !== "ALL") params.set("recipient", who);
  if (q) params.set("q", q);
  const { data } = useApi<NotificationList>(`/api/admin/notifications?${params}`, { fail: "Could not load messages", keepPrevious: true });

  const one = useSave<{ result: string }>({
    fail: "Could not resend",
    onDone: ({ result }, message) => (result === "SENT" ? toast.success : toast.error)(message),
  });
  const all = useSave({ fail: "Could not resend", onDone: (_, message) => toast.success(message) });
  const urlOf = (id: string) => `/api/admin/notifications/${id}/resend`;

  const counts = data?.counts;
  const failed = counts?.FAILED ?? 0;

  return (
    <div className="grid gap-3">
      <div className="-mb-2">
        <PageTitle title="Messages" sub="Every SMS the app sends, and what happened to it" />
      </div>

      {me?.isOwner && (
        <div>
          <Chips
            look="switch"
            label="Section"
            value={tab}
            onChange={setTab}
            options={[
              { key: "log", label: "Messages" },
              { key: "templates", label: "Templates" },
            ]}
          />
        </div>
      )}

      {tab === "templates" && me?.isOwner ? (
        <Templates />
      ) : (
        <>
          {data && (
            <p
              role="status"
              className={`flex items-start gap-2 rounded-lg border px-3 py-2 text-sm ${data.smsConfigured ? "bg-slate-50 text-slate-700" : "border-blue-200 bg-blue-50 text-blue-900"}`}
            >
              <Smartphone className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              {data.smsConfigured
                ? "SMS is switched on. Messages go out through MSG91."
                : "SMS is not set up yet, so messages are only recorded. Use the WhatsApp button on a message to send it by hand for now."}
            </p>
          )}

          <Chips
            look="tabs"
            label="Status"
            value={status}
            onChange={(v) => {
              setStatus(v);
              setPage(1);
            }}
            options={[
              { key: "ALL", label: "All", count: counts?.all },
              { key: "FAILED", label: "Failed", count: counts?.FAILED },
              { key: "SKIPPED", label: "Not sent", count: counts?.SKIPPED },
              { key: "SENT", label: "Sent", count: counts?.SENT },
            ]}
          />
          <div className="grid gap-3 lg:flex lg:items-center lg:justify-between">
            <SearchBox
              id="msg-search"
              label="Search by phone number or booking reference"
              placeholder="Phone number or booking ref"
              value={query}
              onChange={setQuery}
            />
            <Chips
              label="Sent to"
              value={who}
              onChange={(v) => {
                setWho(v);
                setPage(1);
              }}
              options={[
                { key: "ALL", label: "Everyone" },
                { key: "customer", label: "Customers" },
                { key: "technician", label: "Technicians" },
                { key: "admin", label: "Office" },
              ]}
            />
          </div>

          {failed > 0 && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm text-blue-900">
              <span>
                {failed} {failed === 1 ? "message" : "messages"} failed
              </span>
              <Button size="sm" variant="outline" disabled={all.saving} onClick={() => all.send("POST", "/api/admin/notifications/resend-failed")}>
                {all.saving ? "Sending..." : "Resend all failed"}
              </Button>
            </div>
          )}

          {!data ? (
            <ListSkeleton rows={4} />
          ) : data.items.length === 0 ? (
            <EmptyState
              title="No messages here"
              text={q || status !== "ALL" || who !== "ALL" ? "Try clearing a filter." : "Messages show up as soon as the app sends one."}
            />
          ) : (
            <RowList>
              {data.items.map((m) => {
                const st = STATUS_STYLE[m.status];
                const WhoIcon = WHO_ICON[m.recipient];
                return (
                  <li key={m.id} className="grid gap-1.5 px-4 py-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-1.5">
                        <WhoIcon className="h-4 w-4 shrink-0 text-slate-600" aria-hidden="true" />
                        <span className="truncate text-sm font-semibold">{m.label}</span>
                      </div>
                      <span className={`inline-flex shrink-0 items-center gap-1 rounded px-2 py-0.5 text-xs font-medium ${st.badge}`}>
                        <st.Icon className="h-3 w-3" aria-hidden="true" /> {st.label}
                      </span>
                    </div>
                    <p className="text-sm text-slate-600">
                      {WHO_LABEL[m.recipient]} {m.to} &middot; {when(m.createdAt)}
                      {m.bookingRef && m.bookingId && (
                        <>
                          {" "}
                          &middot;{" "}
                          <Link href={`/admin/bookings/${m.bookingId}`} className="text-blue-700 underline">
                            {m.bookingRef}
                          </Link>
                        </>
                      )}
                    </p>
                    {m.body && <p className="break-words text-sm text-slate-900">{m.body}</p>}
                    {data.smsConfigured && m.status !== "SENT" && m.providerResponse && (
                      <p className="break-words text-sm text-slate-600">
                        {m.providerResponse}
                        {m.attempts > 1 ? ` (${m.attempts} tries)` : ""}
                      </p>
                    )}
                    {m.status !== "SENT" && (
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" disabled={one.savingUrl === urlOf(m.id)} onClick={() => one.send("POST", urlOf(m.id))}>
                          {one.savingUrl === urlOf(m.id) ? "Sending..." : "Resend"}
                        </Button>
                        {m.body && (
                          <Button asChild size="sm" variant="outline">
                            <a href={`https://wa.me/91${m.to}?text=${encodeURIComponent(m.body)}`} target="_blank" rel="noopener noreferrer">
                              <MdWhatsapp className="mr-1.5 h-4 w-4" aria-hidden="true" /> WhatsApp
                            </a>
                          </Button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </RowList>
          )}

          {data && <Pager page={page} pageCount={data.pageCount} onPage={setPage} />}

          <p className="text-sm text-slate-600">
            The number that gets an alert for each new booking is set in{" "}
            <Link href="/admin/settings" className="text-blue-700 underline">
              Settings
            </Link>
            .
          </p>
        </>
      )}
    </div>
  );
}

function Templates() {
  const { data } = useApi<{ configured: boolean; items: TemplateInfo[] }>("/api/admin/notifications/templates", { fail: "Could not load templates" });

  if (!data) return <ListSkeleton rows={3} />;
  const ready = data.items.filter((t) => t.hasTemplateId).length;

  const copy = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Copied");
    } catch {
      toast.error("Could not copy");
    }
  };

  return (
    <div className="grid gap-3">
      <Panel>
        <p className="text-sm">
          <strong>
            {ready} of {data.items.length}
          </strong>{" "}
          messages have their MSG91 template id set. {data.configured ? "The MSG91 key is set." : "The MSG91 key is not set yet."}
        </p>
        <p className="mt-1 text-sm text-slate-600">
          Register each text below with DLT and create it in MSG91 with the variables in the same order. Then put its template id in the server setting named
          under it.
        </p>
      </Panel>
      {data.items.map((t) => (
        <section key={t.key} className="grid gap-1.5 rounded-lg border bg-white p-4">
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="text-sm font-semibold">{t.label}</p>
              <p className="text-sm text-slate-600">To {t.recipient === "admin" ? "the office" : `the ${t.recipient}`}</p>
            </div>
            <span
              className={`shrink-0 rounded px-2 py-0.5 text-xs font-medium ${t.hasTemplateId ? "bg-emerald-100 text-emerald-800" : "bg-amber-100 text-amber-800"}`}
            >
              {t.hasTemplateId ? "Ready" : "Needs id"}
            </span>
          </div>
          <p className="break-words rounded-md bg-slate-50 p-2 text-sm">{t.text}</p>
          <p className="break-words text-sm text-slate-600">Variables in order: {t.vars.map((v, i) => `${i + 1} ${v}`).join(", ")}</p>
          <div className="flex flex-wrap items-center gap-2">
            <Button size="sm" variant="outline" onClick={() => copy(t.text)}>
              Copy text
            </Button>
            <code className="break-all text-xs text-muted-foreground">{t.envName}</code>
          </div>
        </section>
      ))}
    </div>
  );
}

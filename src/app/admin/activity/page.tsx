"use client";
import React, { useState } from "react";
import Link from "next/link";
import { useAdmin } from "@/components/custom/admin/AdminContext";
import { useApi } from "@/components/custom/data/useApi";
import { usePagedSearch } from "@/components/custom/data/usePagedSearch";
import { Chips, EmptyState, ListSkeleton, PageTitle, Pager, RowList, SearchBox } from "@/components/custom/admin/ui";
import { ACTIVITY_GROUPS, type ActivityGroupKey } from "@/constants/activity";
import type { ActivityList } from "@/lib/domain/activity";

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

// Who changed what, and when. Owner only.
export default function ActivityPage() {
  const { me } = useAdmin();
  const [group, setGroup] = useState<ActivityGroupKey>("all");
  const { query, setQuery, search, page, setPage } = usePagedSearch();

  const params = new URLSearchParams({ group, page: String(page), ...(search ? { q: search } : {}) });
  const { data, status } = useApi<ActivityList>(`/api/admin/activity?${params}`, { fail: "Could not load the activity log", quiet: [403] });

  if (status === 403 || (me && !me.isOwner)) return <EmptyState title="Only the owner can see this" />;

  return (
    <div>
      <PageTitle title="Activity" sub={data ? `${data.total} recorded changes` : "Who changed what, and when"} />

      <div className="mb-3 grid gap-2 2xl:flex 2xl:items-center 2xl:justify-between">
        <SearchBox id="activity-search" label="Search the activity log" placeholder="Search by action or reference" value={query} onChange={setQuery} />

        <Chips<ActivityGroupKey>
          label="Kind of change"
          value={group}
          onChange={(g) => {
            setGroup(g);
            setPage(1);
          }}
          options={ACTIVITY_GROUPS.map((g) => ({ key: g.key, label: g.label }))}
        />
      </div>

      {!data ? (
        <ListSkeleton />
      ) : data.items.length === 0 ? (
        <EmptyState title="Nothing recorded here" />
      ) : (
        <RowList>
          {data.items.map((a) => (
            <li key={a.id} className="px-4 py-3">
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-medium text-slate-900">{a.label}</p>
                <span className="shrink-0 text-xs text-slate-600">{when(a.createdAt)}</span>
              </div>
              <p className="text-sm text-slate-600">
                By {a.actorName}
                {a.href && (
                  <>
                    {" · "}
                    <Link href={a.href} className="text-blue-700 underline">
                      Open
                    </Link>
                  </>
                )}
              </p>
              {(a.details.before || a.details.after) && (
                <details className="mt-1 text-sm text-slate-600">
                  <summary className="cursor-pointer text-slate-600">Details</summary>
                  {a.details.before && (
                    <p className="mt-1">
                      <span className="font-medium">Before:</span> {a.details.before}
                    </p>
                  )}
                  {a.details.after && (
                    <p className="mt-1">
                      <span className="font-medium">After:</span> {a.details.after}
                    </p>
                  )}
                </details>
              )}
            </li>
          ))}
        </RowList>
      )}

      {data && <Pager page={data.page} pageCount={data.pageCount} onPage={setPage} />}
    </div>
  );
}

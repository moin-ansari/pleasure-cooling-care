"use client";
import React, { use, useState } from "react";
import Link from "next/link";
import { MdCall, MdDirections, MdWhatsapp } from "react-icons/md";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageTitle } from "@/components/custom/admin/ui";
import AdminStatusBadge from "@/components/custom/admin/AdminStatusBadge";
import AssignPanel from "@/components/custom/admin/AssignPanel";
import { AmountsForm, CancelBookingDialog, EditBookingForm, NoteForm, PriceForm } from "@/components/custom/admin/BookingForms";
import { useApi } from "@/components/custom/data/useApi";
import CopyButton from "@/components/custom/copy";
import Waiting from "@/components/custom/data/Waiting";
import Loading from "@/components/custom/loading";
import { friendlyDay } from "@/components/custom/technician/techFormat";
import { CATEGORY_LABELS } from "@/constants/appliances";
import { ADMIN_STATUS_LABELS } from "@/constants/booking";
import { mapsLinkFor } from "@/lib/maps";
import type { AdminBookingDetail } from "@/lib/domain/adminBookings";
import { rupees } from "@/lib/money";
import { placeLabel, slotLabel } from "@/lib/words";

const dt = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" });

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 py-1.5 text-sm">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

export default function BookingPage(props: { params: Promise<{ id: string }> }) {
  const params = use(props.params);
  const { data: booking, status, put } = useApi<AdminBookingDetail>(`/api/admin/bookings/${params.id}`, { fail: "Could not load the booking", quiet: [404] });
  const [editingPrice, setEditingPrice] = useState(false);
  const [fixOpen, setFixOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);

  if (status === 404) {
    return <PageTitle back={{ href: "/admin/bookings", label: "Bookings" }} title="Booking not found" sub="It may belong to another store." />;
  }
  if (!booking) {
    return (
      <Waiting>
        <div className="w-full h-[400px] flex items-center justify-center">
          <Loading label="Please Wait..." />
        </div>
      </Waiting>
    );
  }

  const maps = mapsLinkFor(booking);
  const fullAddress = `${booking.streetAddress}, ${placeLabel(booking.town, booking.district)} ${booking.pincode}`;

  return (
    <div className="grid gap-4">
      <div className="-mb-4">
        <PageTitle
          back={{ href: "/admin/bookings", label: "Bookings" }}
          title={
            <span className="flex flex-wrap items-center gap-3">
              {booking.bookingRef} <AdminStatusBadge status={booking.status} />
            </span>
          }
          sub={`Received ${dt(booking.createdAt)} via ${booking.source.toLowerCase()}${booking.utmCampaign ? `, campaign ${booking.utmCampaign}` : booking.utmSource ? `, from ${booking.utmSource}` : ""}`}
        />
      </div>

      {booking.reassignReason && (
        <div role="alert" className="rounded-lg border border-blue-200 bg-blue-50 p-3 text-sm text-blue-900">
          <p className="font-semibold">{booking.technician?.name ?? "The technician"} cannot attend this job</p>
          <p>{booking.reassignReason}</p>
          <p className="mt-1 text-xs">Choose someone else below. Until you do, the job stays with them.</p>
        </div>
      )}

      {booking.status === "CANCELLED" && booking.cancelReason && (
        <p className="rounded-md border border-slate-300 bg-slate-50 p-3 text-sm">Cancelled: {booking.cancelReason}</p>
      )}

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="grid content-start gap-4 lg:col-span-2">
          <Card className="shadow-none">
            <CardContent className="grid gap-3 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold">{booking.serviceType}</p>
                  <p className="text-xs text-muted-foreground">
                    {CATEGORY_LABELS[booking.applianceCategory]}, {booking.applianceSubType}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  {editingPrice ? null : (
                    <>
                      <p className="text-lg font-semibold">{rupees(booking.price)}</p>
                      {booking.canEditPrice && (
                        <button type="button" className="tap text-sm font-medium text-blue-700" onClick={() => setEditingPrice(true)}>
                          Change price
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>

              {editingPrice && <PriceForm booking={booking} onSaved={put} onClose={() => setEditingPrice(false)} />}

              <dl className="divide-y border-t">
                {booking.problem && <Row label="Problem">{booking.problem}</Row>}
                <Row label="Visit">
                  {friendlyDay(booking.date)}, {slotLabel(booking.time)}
                </Row>
                {booking.confirmedArrivalAt && <Row label="Arrival set">{dt(booking.confirmedArrivalAt)}</Row>}
                {booking.etaAt && booking.status === "ARRIVING" && <Row label="Technician ETA">{dt(booking.etaAt)}</Row>}
                {booking.technicianNotes && booking.status === "DELAYED" && <Row label="Delay reason">{booking.technicianNotes}</Row>}
                {booking.warrantyRedoOfRef && <Row label="Free re-service of">{booking.warrantyRedoOfRef}</Row>}
                {booking.status === "COMPLETED" && (
                  <>
                    {booking.repairDeclined && <Row label="Result">Customer did not go ahead. Visit fee only.</Row>}
                    <Row label={booking.repairDeclined ? "Visit fee" : "Service charge"}>{rupees(booking.laborAmount)}</Row>
                    <Row label="Parts">{rupees(booking.partsAmount)}</Row>
                    <Row label="Cash collected">{rupees(booking.amountCollected ?? 0)}</Row>
                    <Row label="Your commission">{booking.commission !== null ? `${rupees(booking.commission)}` : "None"}</Row>
                    <Row label="Completed">{booking.completedAt ? dt(booking.completedAt) : "-"}</Row>
                    {booking.warrantyExpiresAt && <Row label="Guarantee until">{dt(booking.warrantyExpiresAt)}</Row>}
                  </>
                )}
              </dl>

              {booking.status === "COMPLETED" && (
                <div>
                  {fixOpen ? (
                    <AmountsForm booking={booking} onSaved={put} onClose={() => setFixOpen(false)} />
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setFixOpen(true)}>
                      Correct amounts
                    </Button>
                  )}
                </div>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-none">
            <CardHeader className="flex-row items-center justify-between gap-2 space-y-0 p-4 pb-1">
              <CardTitle className="text-base">Customer</CardTitle>
              {booking.canEdit && !editOpen && (
                <button type="button" className="tap text-sm font-medium text-blue-700" onClick={() => setEditOpen(true)}>
                  Edit
                </button>
              )}
            </CardHeader>
            <CardContent className="grid gap-3 px-4 pb-4">
              {editOpen ? (
                <EditBookingForm booking={booking} onSaved={put} onClose={() => setEditOpen(false)} />
              ) : (
                <>
                  <div>
                    <p className="font-medium">
                      <Link href={`/admin/customers/${booking.mobile}`} className="text-blue-700 underline-offset-2 hover:underline">
                        {booking.customerName}
                      </Link>
                    </p>
                    <p className="text-sm text-muted-foreground">{booking.mobile}</p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button asChild variant="outline" size="sm">
                      <a href={`tel:+91${booking.mobile}`}>
                        <MdCall className="mr-1.5 h-4 w-4" aria-hidden="true" /> Call
                      </a>
                    </Button>
                    <Button asChild variant="outline" size="sm">
                      <a href={`https://wa.me/91${booking.mobile}`} target="_blank" rel="noopener noreferrer">
                        <MdWhatsapp className="mr-1.5 h-4 w-4" aria-hidden="true" /> WhatsApp
                      </a>
                    </Button>
                    {maps && (
                      <Button asChild variant="outline" size="sm">
                        <a href={maps} target="_blank" rel="noopener noreferrer">
                          <MdDirections className="mr-1.5 h-4 w-4" aria-hidden="true" /> Maps
                        </a>
                      </Button>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <p className="text-muted-foreground">{fullAddress}</p>
                    <CopyButton textToCopy={fullAddress} />
                  </div>
                  {maps && (
                    <p className="text-xs text-muted-foreground">
                      {booking.lat !== null ? "Exact location shared by the customer" : "Map is based on the typed address"}
                    </p>
                  )}
                </>
              )}
            </CardContent>
          </Card>

          <Card className="shadow-none">
            <CardHeader className="p-4 pb-1">
              <CardTitle className="text-base">Notes and history</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 px-4 pb-4">
              <NoteForm booking={booking} onSaved={put} />
              <details open={booking.history.length <= 4}>
                <summary className="cursor-pointer text-sm font-medium text-slate-700">History ({booking.history.length})</summary>
                <ol className="mt-2 grid gap-3">
                  {[...booking.history].reverse().map((h) => (
                    <li key={h.id} className="border-l-2 border-blue-200 pl-3 text-sm">
                      <p className="font-medium">
                        {h.fromStatus && h.fromStatus !== h.toStatus
                          ? `${ADMIN_STATUS_LABELS[h.fromStatus]} to ${ADMIN_STATUS_LABELS[h.toStatus]}`
                          : ADMIN_STATUS_LABELS[h.toStatus]}
                      </p>
                      {h.note && <p className="break-words text-muted-foreground">{h.note}</p>}
                      <p className="text-xs text-muted-foreground">
                        {h.actor} &middot; {dt(h.createdAt)}
                      </p>
                    </li>
                  ))}
                </ol>
              </details>
            </CardContent>
          </Card>
        </div>

        <div className="grid content-start gap-4">
          <Card className="shadow-none">
            <CardHeader className="p-4 pb-1">
              <CardTitle className="text-base">Technician</CardTitle>
            </CardHeader>
            <CardContent className="grid gap-3 px-4 pb-4">
              {booking.technician ? (
                <div className="text-sm">
                  <p className="font-medium">
                    <Link href={`/admin/technicians/${booking.technician.id}`} className="inline-block min-h-6 text-blue-700 hover:underline">
                      {booking.technician.name}
                    </Link>
                  </p>
                  <a className="inline-block min-h-6 text-blue-700" href={`tel:+91${booking.technician.phone}`}>
                    {booking.technician.phone}
                  </a>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">No technician assigned yet.</p>
              )}
              {booking.canAssign ? <AssignPanel key={booking.id + booking.status + (booking.technician?.id ?? "")} booking={booking} onChanged={put} /> : null}
            </CardContent>
          </Card>

          {booking.canCancel && (
            <Button variant="outline" className="text-red-600" onClick={() => setCancelOpen(true)}>
              Cancel this booking
            </Button>
          )}
        </div>
      </div>

      {booking.canCancel && <CancelBookingDialog booking={booking} open={cancelOpen} onSaved={put} onClose={() => setCancelOpen(false)} />}
    </div>
  );
}

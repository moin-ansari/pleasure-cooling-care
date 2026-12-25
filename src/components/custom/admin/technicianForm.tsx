"use client";
import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { ImagePlus, Trash2 } from "lucide-react";
import { MdWhatsapp } from "react-icons/md";
import { BUSINESS } from "@/constants/business";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { APPLIANCE_CATEGORIES, CATEGORY_LABELS, type ApplianceCategoryValue } from "@/constants/appliances";
import type { TechnicianDetail } from "@/lib/domain/technicians";
import { useApi, useSave } from "@/components/custom/data/useApi";
import { asNumber, useZodForm } from "@/components/custom/data/useZodForm";
import BaseField from "@/components/custom/admin/Field";
import { PageTitle, Tag } from "@/components/custom/admin/ui";
import { useAdmin } from "@/components/custom/admin/AdminContext";
import type { z } from "@/schema/z";
import { CreateTechnicianSchema, UpdateTechnicianSchema, type CreateTechnicianInput, type UpdateTechnicianInput } from "@/schema/technician";
import type { AdminAreaItem } from "@/lib/domain/serviceAreas";
import type { StoreItem } from "@/lib/domain/stores";

const selectClass =
  "flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2";

// The browser's secure random numbers: Math.random can be predicted, and this PIN opens a technician's account.
const randomPin = () => String(100000 + (crypto.getRandomValues(new Uint32Array(1))[0] % 900000));

type Values = Omit<UpdateTechnicianInput, "showOnWebsite"> & { showOnWebsite?: boolean; pin?: string };
type Output = CreateTechnicianInput | UpdateTechnicianInput;

const toValues = (t?: TechnicianDetail) => ({
  name: t?.name ?? "",
  fatherName: t?.fatherName ?? "",
  phone: t?.phone ?? "",
  workEmail: t?.workEmail ?? "",
  address: t?.address ?? "",
  age: t?.age ?? undefined,
  gender: (t?.gender ?? undefined) as Values["gender"],
  experienceYears: t?.experienceYears ?? undefined,
  photo: t?.photo ?? "",
  accountHolderName: t?.accountHolderName ?? "",
  accountNumber: t?.accountNumber ?? "",
  ifsc: t?.ifsc ?? "",
  idType: t?.idType ?? "",
  idNumber: t?.idNumber ?? "",
  ...(t ? { newPin: "", unlock: false } : { pin: "" }),
  isActive: t?.isActive ?? true,
  showOnWebsite: t?.showOnWebsite ?? false,
  specializations: t?.specializations ?? [],
  serviceAreaIds: t?.serviceAreaIds ?? [],
  storeId: t?.storeId ?? undefined,
});

const Field = (props: React.ComponentProps<typeof BaseField>) => (
  <BaseField labelClass="text-sm font-medium" className="gap-1.5" hintClass="text-xs text-muted-foreground" {...props} />
);

const toggle = <T,>(list: T[], value: T): T[] => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

export default function TechnicianForm({ technician }: { technician?: TechnicianDetail }) {
  const router = useRouter();
  const schema = technician ? UpdateTechnicianSchema : CreateTechnicianSchema;
  const form = useZodForm<Output, Values>(schema as z.ZodType<Output, Values>, toValues(technician));
  const pinField = technician ? "newPin" : "pin";
  const { name, photo, specializations, serviceAreaIds, storeId } = form.watch();
  const { me } = useAdmin();
  const isOwner = me?.isOwner ?? false;
  const { data: areas = [] } = useApi<AdminAreaItem[]>("/api/service-areas?all=true", { fail: "Could not load districts" });
  const { data: allStores } = useApi<StoreItem[]>(isOwner ? "/api/admin/stores" : null);
  const stores = useMemo(() => (allStores ?? []).filter((s) => s.isActive), [allStores]);
  const photoRef = useRef<HTMLInputElement>(null);
  const idRef = useRef<HTMLInputElement>(null);
  // Shown once after a technician is created or their PIN changes. The PIN cannot be looked up again.
  const [login, setLogin] = useState<{ id: string; name: string; email: string; phone: string; pin: string } | null>(null);

  // Only the owner chooses the store. A new technician starts in the owner's own store.
  const { getValues, setValue } = form;
  useEffect(() => {
    const first = stores.find((s) => s.isMain) ?? stores[0];
    if (first && !getValues("storeId")) setValue("storeId", first.id);
  }, [stores, getValues, setValue]);

  // Changes made by a button or a tick. After a failed save, the problem clears as soon as it is fixed.
  const change = (key: "photo" | "newPin" | "pin" | "storeId" | "specializations" | "serviceAreaIds", value: string | string[]) =>
    form.setValue(key, value as never, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });

  // A technician works only in the cities of their own store.
  const storeAreas = isOwner && storeId ? areas.filter((a) => a.storeId === storeId) : areas;
  const changeStore = (id: string) => {
    change("storeId", id);
    change(
      "serviceAreaIds",
      serviceAreaIds.filter((areaId) => areas.some((a) => a.id === areaId && a.storeId === id)),
    );
  };

  const save = useSave<{ id?: string } | undefined>({
    fail: "Could not save. Please try again.",
    leaves: true,
    onDone: (data, message) => {
      toast.success(message);
      const id = data?.id ?? technician!.id;
      const { name: person, workEmail, phone, [pinField]: pin } = form.getValues();
      if (pin) setLogin({ id, name: person, email: workEmail, phone, pin });
      else {
        router.push(`/admin/technicians/${id}`);
        router.refresh();
      }
    },
    onFail: (message) => form.setError("root", { message }),
  });
  const submit = form.handleSubmit((v) => {
    const body = isOwner ? v : { ...v, storeId: undefined };
    if (technician) save.send("PUT", `/api/admin/technicians/${technician.id}`, body);
    else save.send("POST", "/api/admin/technicians", body);
  });

  const photoUpload = useSave<{ url: string }>({
    fail: "Could not upload the photo",
    onDone: ({ url }) => {
      change("photo", url);
      toast.success("Photo uploaded. Save to keep it.");
    },
  });
  const uploadPhoto = (file: File) => {
    const data = new FormData();
    data.append("file", file);
    data.append("folder", "technicians");
    photoUpload.send("POST", "/api/admin/upload", data);
    if (photoRef.current) photoRef.current.value = "";
  };

  const hasIdProof = technician?.hasIdProof ?? false;
  const idProofUrl = `/api/admin/technicians/${technician?.id}/id-proof`;
  const idUpload = useSave({ fail: "Could not save the document", onDone: (_, message) => toast.success(message) });
  const idRemoval = useSave({ fail: "Could not remove it", onDone: (_, message) => toast.success(message) });
  const uploadId = (file: File) => {
    const data = new FormData();
    data.append("file", file);
    idUpload.send("POST", idProofUrl, data);
    if (idRef.current) idRef.current.value = "";
  };
  const removeId = () => {
    if (window.confirm("Remove the ID document?")) idRemoval.send("DELETE", idProofUrl);
  };

  const finishLogin = () => {
    const id = login?.id;
    setLogin(null);
    router.push(id ? `/admin/technicians/${id}` : "/admin/technicians");
    router.refresh();
  };

  const whatsappLogin = login
    ? `https://wa.me/91${login.phone}?text=${encodeURIComponent(`Hi ${login.name.split(" ")[0]}, your ${BUSINESS.name} technician login:\nEmail: ${login.email}\nPIN: ${login.pin}\nOpen: ${typeof window !== "undefined" ? window.location.origin : ""}/technician/login\nPlease do not share your PIN.`)}`
    : "";

  const remover = useSave({
    fail: "Could not delete. Please try again.",
    leaves: true,
    onDone: (_, message) => {
      toast.success(message);
      router.push("/admin/technicians");
      router.refresh();
    },
    onFail: (message) => form.setError("root", { message }),
  });
  const remove = () => {
    if (technician && window.confirm(`Delete ${technician.name}? This cannot be undone.`)) remover.send("DELETE", `/api/admin/technicians/${technician.id}`);
  };
  const saving = save.saving || save.saved || remover.saving || remover.saved;

  return (
    <form onSubmit={submit} className="grid max-w-3xl gap-4" noValidate>
      <div className="-mb-4">
        <PageTitle
          back={technician ? { href: `/admin/technicians/${technician.id}`, label: technician.name } : { href: "/admin/technicians", label: "Team" }}
          title={technician ? `Edit ${technician.name}` : "Add technician"}
        />
      </div>

      {technician && (
        <div className="flex flex-wrap gap-2 text-sm">
          <Tag>{technician.rank.charAt(0) + technician.rank.slice(1).toLowerCase()}</Tag>
          <Tag>{technician.jobsCompletedCount} jobs completed</Tag>
          <Tag>{technician.ratingCount > 0 ? `${technician.averageRating.toFixed(1)} rating (${technician.ratingCount})` : "No ratings yet"}</Tag>
          {technician.isLocked && <Tag tone="red">Locked after wrong PINs</Tag>}
        </div>
      )}

      <Card className="shadow-none">
        <CardHeader className="p-4 pb-1">
          <CardTitle className="text-sm">Personal details</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
          <div className="flex items-center gap-3 sm:col-span-2">
            <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border bg-slate-100">
              {photo ? (
                <Image src={photo} alt="" fill sizes="80px" className="object-cover" unoptimized />
              ) : (
                <span className="flex h-full items-center justify-center text-2xl font-semibold text-slate-400">{name.trim()[0]?.toUpperCase() ?? "?"}</span>
              )}
            </div>
            <div className="grid gap-1">
              <input
                ref={photoRef}
                id="t-photo"
                aria-label="Technician photo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(e) => e.target.files?.[0] && uploadPhoto(e.target.files[0])}
              />
              <div className="flex flex-wrap gap-2">
                <Button type="button" variant="outline" size="sm" disabled={photoUpload.saving} onClick={() => photoRef.current?.click()}>
                  <ImagePlus className="mr-1 h-4 w-4" aria-hidden="true" /> {photoUpload.saving ? "Uploading..." : photo ? "Change photo" : "Add photo"}
                </Button>
                {photo && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => change("photo", "")}>
                    Remove
                  </Button>
                )}
              </div>
              <p className="text-xs text-muted-foreground">A clear face photo. JPG, PNG or WebP, up to 2 MB.</p>
            </div>
          </div>

          <Field id="t-name" error={form.error("name")} label="Full name">
            <Input {...form.bind("t-name", "name")} />
          </Field>
          <Field id="t-father" error={form.error("fatherName")} label="Father's name">
            <Input {...form.bind("t-father", "fatherName")} />
          </Field>
          <Field id="t-age" error={form.error("age")} label="Age">
            <Input type="number" inputMode="numeric" {...form.bind("t-age", "age", asNumber)} />
          </Field>
          <Field id="t-gender" error={form.error("gender")} label="Gender">
            <select className={selectClass} {...form.bind("t-gender", "gender", { setValueAs: (v) => v || undefined })}>
              <option value="">Not set</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
              <option value="OTHER">Other</option>
            </select>
          </Field>
          <Field id="t-phone" error={form.error("phone")} label="Mobile number">
            <Input type="tel" inputMode="numeric" {...form.bind("t-phone", "phone")} />
          </Field>
          <Field id="t-exp" error={form.error("experienceYears")} label="Experience (years)">
            <Input type="number" inputMode="numeric" {...form.bind("t-exp", "experienceYears", asNumber)} />
          </Field>
          <div className="sm:col-span-2">
            <Field id="t-address" error={form.error("address")} label="Address">
              <Input {...form.bind("t-address", "address")} />
            </Field>
          </div>
          <div className="sm:col-span-2">
            <Field id="t-photo-link" error={form.error("photo")} label="Photo" hint="A path like /photo.jpg or an https link. Or use Add photo above.">
              <Input {...form.bind("t-photo-link", "photo")} />
            </Field>
          </div>
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="p-4 pb-1">
          <CardTitle className="text-sm">Login and work</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 px-4 pb-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="t-email" error={form.error("workEmail")} label="Work email" hint="The technician logs in with this email and a PIN.">
              <Input type="email" autoComplete="off" {...form.bind("t-email", "workEmail")} />
            </Field>
            <Field
              id="t-pin"
              error={form.error(pinField)}
              label={technician ? "New PIN" : "PIN"}
              hint={
                technician
                  ? "Leave blank to keep the current PIN. Setting one signs the technician out everywhere."
                  : "6 to 10 digits. Tell the technician; it cannot be viewed again."
              }
            >
              <div className="flex gap-2">
                <Input inputMode="numeric" autoComplete="off" {...form.bind("t-pin", pinField)} />
                <Button type="button" variant="outline" onClick={() => change(pinField, randomPin())}>
                  Generate
                </Button>
              </div>
            </Field>
          </div>

          <fieldset>
            <legend className="text-sm font-medium mb-2">Appliances they repair</legend>
            <div className="flex flex-wrap gap-4">
              {APPLIANCE_CATEGORIES.map((c) => (
                <label key={c} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={specializations.includes(c)}
                    onChange={() => change("specializations", toggle(specializations, c))}
                  />
                  {CATEGORY_LABELS[c]}
                </label>
              ))}
            </div>
          </fieldset>

          {isOwner && stores.length > 1 && (
            <Field id="t-store" label="Store" hint="Which store this technician belongs to. They pay this store, and work only in its cities.">
              <select
                id="t-store"
                value={storeId ?? ""}
                onChange={(e) => changeStore(e.target.value)}
                className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
              >
                {stores.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                    {s.isMain ? " (yours)" : ""}
                  </option>
                ))}
              </select>
            </Field>
          )}

          <fieldset>
            <legend className="text-sm font-medium mb-2">Districts they work in</legend>
            {storeAreas.length === 0 && <p className="text-xs text-muted-foreground">This store has no cities yet.</p>}
            <div className="flex flex-wrap gap-4">
              {storeAreas.map((a) => (
                <label key={a.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4"
                    checked={serviceAreaIds.includes(a.id)}
                    onChange={() => change("serviceAreaIds", toggle(serviceAreaIds, a.id))}
                  />
                  {a.district}
                  {!a.isActive && <span className="text-xs text-muted-foreground">(closed)</span>}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" {...form.register("isActive")} />
            Active (can log in and be assigned jobs)
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4" {...form.register("showOnWebsite")} />
            Show on the website (name, photo and rating appear publicly under &quot;Our Professionals&quot;)
          </label>
          {technician?.isLocked && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="h-4 w-4" {...form.register("unlock")} />
              Unlock this account now
            </label>
          )}
        </CardContent>
      </Card>

      <Card className="shadow-none">
        <CardHeader className="p-4 pb-1">
          <CardTitle className="text-sm">Bank and ID (optional)</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
          <Field id="t-holder" error={form.error("accountHolderName")} label="Account holder name">
            <Input {...form.bind("t-holder", "accountHolderName")} />
          </Field>
          <Field id="t-account" error={form.error("accountNumber")} label="Account number">
            <Input inputMode="numeric" autoComplete="off" {...form.bind("t-account", "accountNumber")} />
          </Field>
          <Field id="t-ifsc" error={form.error("ifsc")} label="IFSC">
            <Input autoComplete="off" {...form.bind("t-ifsc", "ifsc")} />
          </Field>
          <span />
          <Field id="t-idtype" error={form.error("idType")} label="ID type" hint="For example Aadhaar or PAN. Stored for your records, not verified.">
            <Input {...form.bind("t-idtype", "idType")} />
          </Field>
          <Field id="t-idnumber" error={form.error("idNumber")} label="ID number">
            <Input autoComplete="off" {...form.bind("t-idnumber", "idNumber")} />
          </Field>

          <div className="sm:col-span-2 rounded-lg border bg-slate-50 p-3">
            <p className="text-sm font-medium">ID document photo</p>
            {technician ? (
              <>
                <p className="mb-2 text-xs text-muted-foreground">Private. Only admins who can see this technician can open it.</p>
                <input
                  ref={idRef}
                  id="t-idfile"
                  aria-label="ID document photo"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => e.target.files?.[0] && uploadId(e.target.files[0])}
                />
                <div className="flex flex-wrap items-center gap-2">
                  {hasIdProof && (
                    <Button asChild type="button" variant="outline" size="sm">
                      <a href={`/api/admin/technicians/${technician.id}/id-proof`} target="_blank" rel="noopener noreferrer">
                        View
                      </a>
                    </Button>
                  )}
                  <Button type="button" variant="outline" size="sm" disabled={idUpload.saving} onClick={() => idRef.current?.click()}>
                    <ImagePlus className="mr-1 h-4 w-4" aria-hidden="true" /> {idUpload.saving ? "Uploading..." : hasIdProof ? "Replace" : "Add document"}
                  </Button>
                  {hasIdProof && (
                    <Button type="button" variant="ghost" size="sm" className="text-red-600" onClick={removeId}>
                      <Trash2 className="mr-1 h-4 w-4" aria-hidden="true" /> Remove
                    </Button>
                  )}
                  <span className={`text-xs ${hasIdProof ? "text-emerald-700" : "text-muted-foreground"}`}>{hasIdProof ? "On file" : "Nothing on file"}</span>
                </div>
              </>
            ) : (
              <p className="text-xs text-muted-foreground">Save the technician first, then add the ID photo from their edit screen.</p>
            )}
          </div>
        </CardContent>
      </Card>

      {form.errors.root && (
        <p role="alert" className="text-sm text-red-600">
          {form.errors.root.message}
        </p>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        {technician ? (
          <Button type="button" variant="outline" className="text-red-600" onClick={remove} disabled={saving}>
            Delete
          </Button>
        ) : (
          <span />
        )}
        <div className="flex gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.push(technician ? `/admin/technicians/${technician.id}` : "/admin/technicians")}
            disabled={saving}
          >
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : "Save"}
          </Button>
        </div>
      </div>

      <AlertDialog open={login !== null}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Login details for {login?.name}</AlertDialogTitle>
            <AlertDialogDescription asChild>
              <div className="grid gap-1 text-sm text-muted-foreground">
                <span>
                  Email: <strong className="text-foreground">{login?.email}</strong>
                </span>
                <span>
                  PIN: <strong className="font-mono text-lg text-foreground">{login?.pin}</strong>
                </span>
                <span className="pt-2">This PIN is shown only now and cannot be looked up later. Send it to the technician, then close this.</span>
              </div>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter className="gap-2 sm:justify-between">
            <Button asChild variant="outline">
              <a href={whatsappLogin} target="_blank" rel="noopener noreferrer">
                <MdWhatsapp className="mr-1.5 h-4 w-4" aria-hidden="true" /> Send on WhatsApp
              </a>
            </Button>
            <AlertDialogAction onClick={finishLogin}>Done</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </form>
  );
}

"use client";
import { get, useForm, type DefaultValues, type FieldError, type FieldValues, type Path, type RegisterOptions } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "@/schema/z";

// A form checked by the same rules the server uses (src/schema), with each problem shown at its own field.
export function useZodForm<Out, In extends FieldValues>(schema: z.ZodType<Out, In>, defaultValues: DefaultValues<In>) {
  const form = useForm<In, unknown, Out>({ resolver: zodResolver(schema), defaultValues });
  const error = (name: Path<In>) => (get(form.formState.errors, name) as FieldError | undefined)?.message;
  return {
    ...form,
    errors: form.formState.errors,
    error,
    // Empties boxes for the next entry and keeps the rest. "" because the library leaves the old text in a box set to undefined.
    clear: (...names: Path<In>[]) => form.reset({ ...form.getValues(), ...Object.fromEntries(names.map((n) => [n, ""])) }),
    // Everything an input needs. `id` must match the Field around it.
    bind: (id: string, name: Path<In>, options?: RegisterOptions<In, Path<In>>) => ({
      id,
      ...form.register(name, options),
      "aria-invalid": error(name) ? true : undefined,
      "aria-describedby": error(name) ? `${id}-error` : undefined,
    }),
  };
}

// An empty number box means "not filled in", which each rule can allow or refuse. An empty optional box means none.
export const asNumber = { setValueAs: (v: unknown) => (v === "" || v === null || v === undefined ? undefined : Number(v)) };
export const asTrimmed = { setValueAs: (v: unknown) => (typeof v === "string" ? v.trim() : v) };
export const asOptional = { setValueAs: (v: unknown) => (v === "" || v === null ? undefined : v) };

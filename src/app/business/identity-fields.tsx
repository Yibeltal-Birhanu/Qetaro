"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import { FileCheck2 } from "lucide-react";
import { idFileMessage, maxIdBytes } from "@/lib/id-upload";
import { Field, Input } from "@/components/ui/field";

export function IdentityFields({ individual = false }: { individual?: boolean }) {
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  return (
    <fieldset className="space-y-4">
      <legend className="flex items-center gap-2 text-title font-semibold">
        <FileCheck2 className="size-5 text-brand" aria-hidden="true" /> Owner verification
      </legend>
      <p className="text-sm text-ink-soft">Only platform administrators can open these documents for review. Your TIN and ID photo stay off your public profile.</p>
      <Field id="tin" label={individual ? "TIN (optional for individuals)" : "Business tax identification number (TIN)"} hint="Enter all 10 digits, including leading zeros.">
        <Input name="tin" id="tin" inputMode="numeric" pattern="[0-9]{10}" maxLength={10}
          autoComplete="off" required={!individual} aria-describedby="tin-hint" />
      </Field>
      <Field id="idPhoto" label="Photo of the owner’s ID" error={error}
        hint="Upload a clear JPEG or PNG up to 5 MB. Large photos are resized on your device. Keep all four corners visible.">
        <input type="file" name="idPhoto" id="idPhoto" accept="image/png,image/jpeg" required
          aria-describedby={error ? "idPhoto-error" : "idPhoto-hint"}
          className="block w-full min-w-0 cursor-pointer rounded-control border border-dashed border-line-strong p-3 text-sm file:mr-3 file:rounded-control file:bg-brand-soft file:px-3 file:py-2 file:font-medium file:text-brand-ink"
          onChange={(event) => {
            const input = event.currentTarget;
            const file = input.files?.[0];
            const invalid = file && (file.size > maxIdBytes || !["image/jpeg", "image/png"].includes(file.type));
            if (invalid) input.value = "";
            setError(invalid ? idFileMessage : "");
            setPreview(file && !invalid ? URL.createObjectURL(file) : "");
          }} />
      </Field>
      {preview && <Image src={preview} unoptimized width={480} height={300} alt="ID photo preview"
        className="max-h-56 w-full rounded-control bg-sunken object-contain" />}
    </fieldset>
  );
}

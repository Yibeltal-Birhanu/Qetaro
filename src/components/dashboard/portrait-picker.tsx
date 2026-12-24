"use client";

import Image from "next/image";
import { Camera } from "lucide-react";
import { useEffect, useId, useState } from "react";

export function PortraitPicker({ photo, onChange, currentId, disabled }: {
  photo: File | null;
  onChange: (photo: File | null) => void;
  currentId?: string | null;
  disabled: boolean;
}) {
  const id = useId();
  const [preview, setPreview] = useState("");
  const [error, setError] = useState("");
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);
  const src = photo ? preview : currentId ? "/api/v1/photos/" + currentId : "";
  return (
    <div className="flex items-center gap-4 rounded-surface border border-line bg-paper p-4">
      <div className="grid size-20 shrink-0 place-items-center overflow-hidden rounded-full bg-brand-soft text-brand">
        {src ? <Image src={src} unoptimized width={80} height={80} alt="Profile preview" className="size-full object-cover" />
          : <Camera className="size-7" aria-hidden="true" />}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-semibold">Profile photo {currentId === undefined && "(optional)"}</p>
        <p id={id + "-hint"} className="mt-1 text-xs text-ink-soft">Shown to customers. JPEG or PNG, up to 3 MB, at least 160 × 160 px.</p>
        <div className="mt-2 flex flex-wrap items-center gap-4 text-sm font-medium">
          <label className="cursor-pointer text-brand underline underline-offset-4 focus-within:ring-2">
            {photo || currentId ? "Change photo" : "Choose photo"}
            <input type="file" className="sr-only" disabled={disabled} accept="image/jpeg,image/png"
              aria-describedby={id + "-hint"} onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = "";
                if (!file) return;
                if (!["image/jpeg", "image/png"].includes(file.type) || !file.size || file.size > 3 * 1024 * 1024) {
                  setError("Choose a JPEG or PNG up to 3 MB.");
                  return;
                }
                setError("");
                setPreview(URL.createObjectURL(file));
                onChange(file);
              }} />
          </label>
          {photo && <button type="button" className="text-ink-soft" disabled={disabled}
            onClick={() => { setError(""); setPreview(""); onChange(null); }}>{currentId ? "Undo" : "Remove"}</button>}
        </div>
        {error && <p role="alert" className="mt-1 text-sm text-danger">{error}</p>}
      </div>
    </div>
  );
}

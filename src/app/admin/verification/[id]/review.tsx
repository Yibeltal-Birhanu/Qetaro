"use client";

import Image from "next/image";
import { useState, useTransition } from "react";
import { VerificationPill } from "@/components/ui/status";
import { Dialog } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";
import { ApplicationActions } from "@/components/admin/application-actions";

type Document = { owner: string; revision: string; tin: string; image: string };

export function Review({ businessId, status: initialStatus, submitted, canReinstate, load }: {
  businessId: string;
  status: string;
  submitted: boolean;
  canReinstate: boolean;
  load: () => Promise<Document>;
}) {
  const [status, setStatus] = useState(initialStatus);
  const [document, setDocument] = useState<Document | null>(null);
  const [zoom, setZoom] = useState(false);
  const [checked, setChecked] = useState(false);
  const [error, setError] = useState(false);
  const [loading, start] = useTransition();

  function show() {
    setError(false);
    start(async () => {
      try { setDocument(await load()); }
      catch { setError(true); }
    });
  }

  return (
    <section className="rounded-surface border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-title font-semibold">Owner verification</h2>
        <span role="status"><VerificationPill status={status} /></span>
      </div>
      {submitted && status === "PENDING_REVIEW" ? (
        <>
          <p className="my-3 text-sm text-ink-soft">Private documents. Each view is recorded in the audit log.</p>
          {document ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium">Applicant · {document.owner}</p>
                <p className="tabular font-medium">TIN · {document.tin || "Optional for individuals · Not supplied"}</p>
                <Button size="sm" variant="secondary" onClick={() => { setChecked(false); setDocument(null); }}>Hide ID</Button>
              </div>
              <button type="button" className="my-4 w-full cursor-zoom-in text-sm text-brand" onClick={() => setZoom(true)}>
                <Image unoptimized src={document.image} alt="Submitted owner identification" width={900} height={600}
                  className="mb-2 h-auto w-full rounded-control border border-line" />
                Enlarge ID photo
              </button>
              <Dialog open={zoom} onClose={() => setZoom(false)} title="Owner ID" size="lg">
                <div className="overflow-auto">
                  <Image unoptimized src={document.image} alt="Enlarged identification" width={1400} height={900}
                    className="h-auto max-w-none" />
                </div>
              </Dialog>
                <label className="flex items-start gap-3 text-sm">
                  <input className="mt-0.5 size-4 shrink-0 accent-brand" type="checkbox" checked={checked}
                    onChange={(event) => setChecked(event.target.checked)} />
                  I checked the owner’s ID, any supplied TIN and application details.
                </label>
            </>
          ) : <Button loading={loading} variant="secondary" onClick={show}>View ID photo and TIN</Button>}
          {error && <Alert className="mt-3" tone="danger">Could not open this document. Refresh and try again.</Alert>}
        </>
      ) : (
        <p className="mt-3 text-sm text-ink-soft">
          {status !== "PENDING_REVIEW" ? "Owner documents are accessible only during a pending review." :
            "The owner must provide their required verification documents on the business page before approval."}
        </p>
      )}
      <div className="mt-5 border-t border-line pt-4">
        <ApplicationActions businessId={businessId} status={status} canReinstate={canReinstate}
          onSaved={(updated) => {
            setStatus(updated);
            setDocument(null);
            setChecked(false);
          }}
          revision={checked ? document?.revision : undefined} />
      </div>
    </section>
  );
}

"use client";

import { useState } from "react";
import { businessTypes } from "@/lib/business-types";
import { categoryLabel } from "@/lib/brand";
import { Field, Input, Textarea } from "@/components/ui/field";
import { ActionForm } from "@/components/action-form";
import { Button } from "@/components/ui/button";
import { IdentityFields } from "./identity-fields";
import { businessAction } from "./actions";

export function ApplicationForm({ phone, email, demo, owner }: { owner?: string; demo: boolean; phone: string; email: string | null }) {
  const [category, setCategory] = useState<keyof typeof businessTypes>("CLINIC");
  const [home, setHome] = useState(false);
  const type = businessTypes[category];
  const [service, setService] = useState("");
  const [duration, setDuration] = useState("30");
  return (
    <ActionForm submit={businessAction} action={owner ? "adminApply" : "apply"} label="Submit for review">
      {owner && <input type="hidden" name="owner" value={owner}/>}
      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="min-w-0 rounded-surface border border-line bg-surface p-5 sm:p-7">
          <label className="mb-5 flex cursor-pointer items-start gap-3 rounded-surface bg-brand-soft p-4">
            <input className="mt-1 size-4 accent-brand" type="checkbox" name="homeVisits" checked={home} onChange={e => {
              setHome(e.target.checked);
              if (e.target.checked && category === "CLINIC") { setCategory("BARBERSHOP"); setService(""); }
            }} />
            <span><strong>Independent professional · Home visits</strong><br />Travel to customers for haircuts, styling, makeup, massage or another personal service. No storefront required.</span>
          </label>
          <fieldset className="mb-6">
            <legend className="mb-3 text-title font-semibold">Business type</legend>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(Object.keys(businessTypes) as (keyof typeof businessTypes)[]).filter(value => !home || value !== "CLINIC").map((value) => (
                <label key={value} className="flex cursor-pointer items-center gap-2 rounded-surface border border-line bg-surface p-3 text-sm has-checked:border-brand has-checked:bg-brand-soft">
                  <input type="radio" name="category" value={value} checked={value === category}
                    className="accent-brand" onChange={() => {
                      setCategory(value);
                      setService("");
                      setDuration("30");
                    }} />
                  {categoryLabel(value)}
                </label>
              ))}
            </div>
          </fieldset>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="name" label={home ? "Public profile name" : "Business name"}><Input id="name" name="name" minLength={2} maxLength={120} required /></Field>
            <Field id="area" label={home ? "Areas you serve in Hawassa" : "Area in Hawassa"}><Input id="area" name="area" minLength={2} maxLength={120} required /></Field>
            {!home && <Field className="sm:col-span-2" id="address" label="Street address or landmark">
              <Input id="address" name="address" minLength={3} maxLength={300} required />
            </Field>}
            <Field id="phone" label={home ? "Private contact phone" : "Public business phone"}><Input id="phone" name="phone" type="tel" defaultValue={phone} required /></Field>
            <Field id="email" label="Private business email (optional)"><Input id="email" name="email" type="email" defaultValue={email ?? ""} /></Field>
            <Field className="sm:col-span-2" id="description" label={home ? "About you, your skills and experience" : "Business description"}>
              <Textarea id="description" name="description" minLength={5} maxLength={1000} required />
            </Field>
          </div>
          <h2 className="mt-7 border-t border-line pt-6 text-title font-semibold">{type.services}</h2>
          <p className="my-2 text-sm text-ink-soft">Choose a starting point or enter your own service.</p>
          <div className="mb-4 flex flex-wrap gap-2">
            {type.templates.map(([name, minutes]) => (
              <Button key={name} variant="secondary" onClick={() => {
                setService(name);
                setDuration(String(minutes));
              }}>{name} · {minutes} min</Button>
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="service" label="First service"><Input id="service" name="service" value={service} onChange={(e) => setService(e.target.value)} minLength={2} maxLength={120} required /></Field>
            <Field id="provider" label={home ? "Your public professional name" : `First ${type.person}’s public display name`}><Input id="provider" name="provider" minLength={2} maxLength={120} required /></Field>
            <Field id="duration" label="Duration in minutes"><Input id="duration" name="duration" type="number" min={5} max={480} value={duration} onChange={(e) => setDuration(e.target.value)} required /></Field>
            <Field id="price" label={home ? "Price including travel (ETB)" : "Service price in ETB (optional)"}><Input id="price" required={home} name="price" type="number" min={0} max={1000000} step="0.01" /></Field>
          </div>
        </div>
        <div className="min-w-0 space-y-6">
          <div className="rounded-surface border border-line bg-surface p-5 sm:p-7"><IdentityFields individual={home} /></div>
          <fieldset className="min-w-0 rounded-surface border border-line bg-surface p-5 sm:p-7">
            <legend className="float-left w-full text-title font-semibold">Opening hours · East Africa Time</legend>
            <p className="clear-both pt-1 text-sm text-ink-soft">Your first {type.person} will follow these hours. You can change individual schedules after activation.</p>
            <div className="my-3 flex flex-wrap gap-4">
              {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day, i) => (
                <label key={day} className="flex items-center gap-1.5 py-2 text-sm">
                  <input className="size-4 accent-brand" type="checkbox" name="weekday" value={i} defaultChecked={i !== 0} /> {day}
                </label>
              ))}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field id="open" label="Opens"><Input id="open" name="open" type="time" defaultValue="09:00" required /></Field>
              <Field id="close" label="Closes"><Input id="close" name="close" type="time" defaultValue="17:00" required /></Field>
            </div>
            <p className="mt-4 text-sm text-ink-soft">{home ? "Allow 30 minutes between visits for travel. After approval, add your portrait and portfolio in Gallery." : type.guidance} {!home && category === "SPA" && "A 15-minute buffer is included by default."} {category === "BARBERSHOP" && "Bookings can start every five minutes."}</p>
          </fieldset>
        </div>
      </div>
      <p className="mt-6 mb-3 text-sm text-ink-soft">Submitting sends your application to TeraHub for review. {demo ? "Your business will be listed after approval. Test payments are free." : "You will choose a plan and pay only after approval."}</p>
    </ActionForm>
  );
}

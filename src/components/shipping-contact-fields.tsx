"use client";

import { useState } from "react";
import { Input, Select } from "@/components/ui";
import type { ShippingContact } from "@/lib/order-shipping";

/*
 * Contato do Supplier para o agente de carga (dono, 22/12/2026;
 * docs/FREIGHT_BOOKING.md): escolher um dos contatos do cadastro preenche os
 * três campos; digitar outro grava um contato novo na lista.
 */
export function ShippingContactFields({
  contacts,
  value,
  texts,
}: {
  contacts: ShippingContact[];
  value: ShippingContact;
  texts: {
    pick: string;
    other: string;
    name: string;
    email: string;
    phone: string;
    saved: string;
  };
}) {
  const clean = (c: ShippingContact) => ({
    name: c.name ?? "",
    email: c.email ?? "",
    phone: c.phone ?? "",
  });
  const [form, setForm] = useState(clean(value));
  const same = (c: ShippingContact) => {
    const x = clean(c);
    return (
      x.name === form.name && x.email === form.email && x.phone === form.phone
    );
  };
  const picked = contacts.findIndex(same);
  const fields = [
    ["name", texts.name, "text", 120],
    ["email", texts.email, "email", 254],
    ["phone", texts.phone, "tel", 60],
  ] as const;
  return (
    <div className="space-y-1.5">
      {contacts.length ? (
        <Select
          search
          dense
          value={picked >= 0 ? String(picked) : ""}
          onChange={(e) => {
            const c = contacts[Number(e.target.value)];
            setForm(
              e.target.value && c
                ? clean(c)
                : { name: "", email: "", phone: "" },
            );
          }}
          aria-label={texts.pick}
          data-shipping-contact-pick
        >
          <option value="">{texts.other}</option>
          {contacts.map((c, i) => (
            <option key={i} value={String(i)}>
              {[c.name, c.email, c.phone].filter(Boolean).join(" · ")}
            </option>
          ))}
        </Select>
      ) : null}
      {fields.map(([key, label, type, max]) => (
        <Input
          key={key}
          dense
          type={type}
          name={`contact_${key}`}
          value={form[key]}
          maxLength={max}
          placeholder={label}
          aria-label={label}
          onChange={(e) => setForm((f) => ({ ...f, [key]: e.target.value }))}
          data-shipping-contact={key}
        />
      ))}
      <p className="text-[11px] text-zinc-500">{texts.saved}</p>
    </div>
  );
}

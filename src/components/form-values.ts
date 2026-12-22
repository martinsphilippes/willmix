/*
 * Ler e devolver os valores de um formulário no navegador. Usam as mesmas
 * regras a ficha com rascunho próprio (`FormDraftGuard`) e o guardião de todo
 * formulário do portal (`FormKeeper`; padrão P5, docs/ARQUITETURA.md, "Erro
 * que leva ao campo e mantém o digitado"). Arquivo e senha nunca entram.
 */

/** Evento na <form>: componentes com estado próprio (programação, Pantone, busca) se restauram. */
export const DRAFT_RESTORE_EVENT = "wellmix:draft-restore";
/**
 * Marca na <form> enquanto a restauração devolve os valores: quem reage a
 * digitação (ex.: marcar a linha ao digitar a quantidade) ignora os eventos
 * que a própria restauração dispara.
 */
export const DRAFT_RESTORING_ATTR = "data-draft-restoring";
/** Marca na <form> que tem rascunho próprio (`FormDraftGuard`). */
export const DRAFT_GUARDED_ATTR = "data-draft-guarded";

export type FormField =
  HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
export type FormValues = Record<string, string>;

const isCheckbox = (el: FormField): el is HTMLInputElement =>
  el instanceof HTMLInputElement && el.type === "checkbox";
const isRadio = (el: FormField): el is HTMLInputElement =>
  el instanceof HTMLInputElement && el.type === "radio";

/**
 * Nome do campo; o valor em dinheiro visível (sem nome) usa o do campo oculto.
 * Caixa de marcar e opção: nome + valor (marcada "1", desmarcada "").
 */
function baseKey(el: FormField): string {
  if (isCheckbox(el)) return el.name ? `check:${el.name}=${el.value}` : "";
  if (isRadio(el)) return el.name ? `radio:${el.name}=${el.value}` : "";
  if (el.name) return el.name;
  const money = el.getAttribute("data-money");
  return money ? `money:${money}` : "";
}

function eligible(el: Element): el is FormField {
  if (!(
    el instanceof HTMLInputElement ||
    el instanceof HTMLSelectElement ||
    el instanceof HTMLTextAreaElement
  ))
    return false;
  if (!baseKey(el) || el.disabled) return false;
  // Valor calculado pela tela (ex.: especificação automática): não é digitado,
  // e devolvê-lo como se fosse a trocaria para "manual" com texto velho.
  if (el.hasAttribute("data-draft-skip")) return false;
  if (el instanceof HTMLInputElement) {
    // Oculto só quando marcado (ex.: cores Pantone, o escolhido da busca).
    if (el.type === "hidden") return el.hasAttribute("data-draft");
    return !["file", "password", "submit", "button", "image", "reset"].includes(
      el.type,
    );
  }
  return true;
}

/**
 * Os campos do formulário e a chave de cada um, inclusive os ligados por
 * `form=` fora do <form>. Nome repetido (uma linha por produto com os mesmos
 * campos): da segunda em diante, a chave leva a posição ("price#2").
 */
export function formFieldKeys(form: HTMLFormElement): Map<FormField, string> {
  const seen = new Map<string, number>();
  const out = new Map<FormField, string>();
  for (const el of Array.from(form.elements)) {
    if (!eligible(el)) continue;
    const key = baseKey(el);
    const n = (seen.get(key) ?? 0) + 1;
    seen.set(key, n);
    out.set(el, n === 1 ? key : `${key}#${n}`);
  }
  return out;
}

/** O texto do escolhido na busca (`SearchPicker`), ao lado do id guardado. */
export const draftLabelKey = (key: string) => `label:${key}`;

export function collectFormValues(form: HTMLFormElement): FormValues {
  const out: FormValues = {};
  for (const [el, key] of formFieldKeys(form)) {
    out[key] =
      isCheckbox(el) || isRadio(el) ? (el.checked ? "1" : "") : el.value;
    const label = el.getAttribute("data-draft-label");
    if (label !== null) out[draftLabelKey(key)] = label;
  }
  return out;
}

/**
 * Devolve os valores aos campos. Listas primeiro: escolher o fornecedor
 * preenche Local/Loja/Telefone, e o que foi digitado neles vem depois. O que
 * a pessoa já mexeu de novo (`touched`) fica como ela deixou.
 */
export function applyFormValues(
  form: HTMLFormElement,
  values: FormValues,
  touched?: ReadonlySet<EventTarget>,
) {
  const fields = [...formFieldKeys(form)].filter(
    ([el, key]) =>
      !(el instanceof HTMLInputElement && el.type === "hidden") &&
      !touched?.has(el) &&
      key in values,
  );
  fields.sort(
    ([a], [b]) =>
      Number(b instanceof HTMLSelectElement) -
      Number(a instanceof HTMLSelectElement),
  );
  // Restauração em andamento: a moeda devolvida pelo rascunho não converte
  // o valor (só a troca feita pela pessoa converte; dono, 21/11/2026).
  form.setAttribute(DRAFT_RESTORING_ATTR, "1");
  try {
    for (const [el, key] of fields) {
      const value = values[key];
      if (isCheckbox(el)) {
        // O clique de verdade: o React e o que depende da caixa acompanham.
        if (el.checked !== (value === "1")) el.click();
        continue;
      }
      if (isRadio(el)) {
        if (value === "1" && !el.checked) el.click();
        continue;
      }
      if (el.value === value) continue;
      setNativeValue(el, value);
      el.dispatchEvent(new Event("input", { bubbles: true }));
      el.dispatchEvent(new Event("change", { bubbles: true }));
    }
  } finally {
    form.removeAttribute(DRAFT_RESTORING_ATTR);
  }
}

/** Troca o valor de um jeito que o React percebe (campos controlados também). */
function setNativeValue(el: FormField, value: string) {
  const proto =
    el instanceof HTMLSelectElement
      ? HTMLSelectElement.prototype
      : el instanceof HTMLTextAreaElement
        ? HTMLTextAreaElement.prototype
        : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value")?.set;
  if (setter) setter.call(el, value);
  else el.value = value;
}

/**
 * Deixa o campo à vista antes de levar a pessoa até ele: abre o bloco
 * recolhido (<details>), a aba (`TabBar`) e a caixa (`QuickDialog`) em que
 * ele está.
 */
export function revealField(el: HTMLElement) {
  for (
    let d = el.closest("details");
    d;
    d = d.parentElement?.closest("details") ?? null
  )
    d.open = true;
  const panel = el.closest<HTMLElement>("[data-tab-panel]");
  if (panel?.hidden)
    document
      .querySelector<HTMLElement>(
        `[data-tab-bar] [data-tab="${panel.dataset.tabPanel}"]`,
      )
      ?.click();
  const dialog = el.closest("dialog");
  if (dialog && !dialog.open) dialog.showModal();
}

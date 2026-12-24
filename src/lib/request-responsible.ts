import { activityDueAt, type ActivityDays } from "@/lib/activity-due";
import type { ActionKey } from "@/lib/auth/function-access";
import type { Request } from "@/lib/db/schema";
import { brasiliaDay } from "@/lib/dates";
import type {
  NextStep,
  NextStepKey,
  PurchaseProgress,
} from "@/lib/services/request-list";
import { kindGate, type TaskGate } from "@/lib/task-owner";
import type { TurnParty } from "@/lib/turn";

/*
 * Quem age e até quando em cada passo da encomenda (dono, 19/11/2026;
 * docs/ORDER_LEVEL_LISTS.md, seção 6, e docs/TURNS.md). Regras puras: a
 * lista de Encomendas, o CSV e os testes usam a mesma resposta.
 *
 * Nada é gravado: o responsável sai da mesma regra que põe a ação nas
 * Pendências. Na Wellmix é quem tem a função (ou a tela) da etapa, pela
 * porta das Pendências (`kindGate`, src/lib/task-owner.ts); os
 * administradores podem agir em tudo e aparecem à parte. No cliente, os
 * logins que podem confirmar a venda. No fornecedor, o parceiro da cotação
 * ou da solicitação e os logins dele. O Analista é outro campo e não entra.
 */

/** De quem é o passo: a mesma regra de quem recebe a pendência. */
export type StepOwner =
  /** Equipe Wellmix pela porta da pendência (sem quem tem `except`). */
  | { kind: "team"; gate: TaskGate; except?: ActionKey }
  /** Os logins do cliente que podem confirmar a venda. */
  | { kind: "customer" }
  /** Os parceiros da cotação ou da solicitação ao fornecedor. */
  | { kind: "partners" }
  /**
   * Falta quem aja: o cliente sem login que confirme (`login`, a pendência
   * vai ao administrador) ou a etapa sem responsável no fluxo (`flow`,
   * decisões em aberto do docs/TURNS.md).
   */
  | { kind: "missing"; reason: "login" | "flow" }
  /** Pedido gerado: a parte do marco atual (só no filtro de um lote). */
  | { kind: "order" };

const team = (kind: string, except?: ActionKey): StepOwner => ({
  kind: "team",
  gate: kindGate(kind) ?? { admin: true },
  ...(except ? { except } : {}),
});

/** A regra de quem age em cada passo (nulo: nada a fazer). */
export function stepOwner(key: NextStepKey): StepOwner | null {
  switch (key) {
    case "none":
      return null;
    case "confirm":
      return { kind: "customer" };
    case "login":
      return { kind: "missing", reason: "login" };
    // "Gerar o pedido de compra" depois da amostragem: ainda não é
    // pendência de ninguém (docs/TURNS.md, decisão 5).
    case "purchase_order":
      return { kind: "missing", reason: "flow" };
    case "quote_answer":
    case "supplier_answer":
    case "sampling_send":
      return { kind: "partners" };
    case "order":
      return { kind: "order" };
    // "Encomenda nova": quem abre Encomendas, menos quem escolhe a
    // estratégia (que a vê no passo Estratégia de compra).
    case "new":
      return team("new_request", "purchaseStrategy.choose");
    case "strategy":
      return team("purchase_strategy");
    case "strategy_approve":
      return team("purchase_strategy_approve");
    case "strategy_order":
      return team("purchase_strategy_order");
    case "quote_choose":
      return team("purchase_quote_choose");
    case "quote_empty":
      return team("purchase_quote_empty");
    case "supplier_decide":
      return team("supplier_request");
    case "sampling_validate":
      return team("sampling_validate");
  }
}

/** Parceiro que age no passo e o prazo da pendência dele. */
export interface StepPartner {
  supplierId: string;
  dueAt: string | null;
}

/**
 * Os parceiros do passo do fornecedor, cada um uma vez (o prazo mais
 * próximo): convidados ainda no prazo (cotação), fornecedor com a vez na
 * negociação ou com a amostragem a enviar.
 */
export function stepPartners(
  key: NextStepKey,
  purchase: PurchaseProgress | null | undefined,
): StepPartner[] {
  const list: StepPartner[] =
    key === "quote_answer"
      ? (purchase?.quote?.invites ?? []).map((i) => ({
          supplierId: i.supplierId,
          dueAt: i.dueAt,
        }))
      : key === "supplier_answer"
        ? (purchase?.supplierRequests ?? [])
            .filter((r) => r.negotiation === "supplier" && r.supplierId)
            .map((r) => ({
              supplierId: r.supplierId!,
              dueAt: r.negotiationDueAt ?? null,
            }))
        : key === "sampling_send"
          ? (purchase?.supplierRequests ?? [])
              .filter(
                (r) =>
                  r.status === "approved" &&
                  r.sampling === "supplier" &&
                  r.supplierId,
              )
              .map((r) => ({
                supplierId: r.supplierId!,
                dueAt: r.samplingDueAt ?? null,
              }))
          : [];
  const out = new Map<string, StepPartner>();
  for (const p of list) {
    const cur = out.get(p.supplierId);
    if (!cur || (p.dueAt && (!cur.dueAt || p.dueAt < cur.dueAt)))
      out.set(p.supplierId, p);
  }
  return [...out.values()];
}

/**
 * Prazo da ação: um instante (SLA da pendência) ou um dia (o prazo de
 * resposta da solicitação e o do marco do pedido, que vencem no dia
 * seguinte).
 */
export interface StepDue {
  at: string;
  day: boolean;
}

const earliest = (list: readonly (string | null | undefined)[]) =>
  list
    .filter((v): v is string => !!v)
    .sort((a, b) => Date.parse(a) - Date.parse(b))[0] ?? null;

/** O que da solicitação conta o prazo de cada passo. */
export type StepDueRequest = Pick<Request, "createdAt"> &
  Partial<Pick<Request, "deadline" | "strategySentAt">>;

/** O prazo da atividade, em dias inteiros (vence no dia seguinte). */
function activityStepDue(
  key: NextStepKey,
  request: StepDueRequest,
  purchase: PurchaseProgress | null | undefined,
  days: ActivityDays,
): string | null {
  const requests = purchase?.supplierRequests ?? [];
  switch (key) {
    case "confirm":
      return activityDueAt("customer_confirm", request.createdAt, days);
    case "login":
      return activityDueAt("customer_login", request.createdAt, days);
    case "strategy":
      return activityDueAt(
        "purchase_strategy",
        request.strategySentAt ?? request.createdAt,
        days,
      );
    case "strategy_approve":
    case "strategy_order":
      return purchase?.decision?.dueAt ?? null;
    case "quote_choose":
    case "quote_empty":
      return purchase?.quote?.dueAt ?? null;
    case "sampling_validate":
      return earliest(
        requests
          .filter((r) => r.sampling === "wellmix")
          .map((r) => r.samplingDueAt),
      );
    case "purchase_order":
      return earliest(
        requests
          .filter((r) => r.status === "approved")
          .map((r) => r.orderDueAt),
      );
    default:
      return null;
  }
}

/**
 * Prazo da pendência do passo (dono, 19/11/2026, decisão 4, e 24/12/2026: toda
 * atividade tem prazo configurável; docs/SLA_PANEL.md): o mesmo das
 * Pendências. Cotação: o convite de cada parceiro ou o do Comprador; resposta
 * e decisão na Pre-order: o SLA da negociação; amostragem: enviar ou validar;
 * confirmar, estratégia e login: o da atividade; pedido: o prazo do marco. A
 * nova (`new`) segue o prazo de resposta da solicitação.
 */
export function stepDue(
  step: NextStep,
  request: StepDueRequest,
  purchase: PurchaseProgress | null | undefined,
  days: ActivityDays,
): StepDue | null {
  const activity = activityStepDue(step.key, request, purchase, days);
  if (activity) return { at: brasiliaDay(activity), day: true };
  const own =
    step.key === "quote_answer" ||
    step.key === "supplier_answer" ||
    step.key === "sampling_send"
      ? earliest(stepPartners(step.key, purchase).map((p) => p.dueAt))
      : step.key === "supplier_decide"
        ? earliest(
            (purchase?.supplierRequests ?? [])
              .filter((r) => r.negotiation === "wellmix")
              .map((r) => r.negotiationDueAt),
          )
        : null;
  if (own) return { at: own, day: false };
  if (step.key === "order")
    return step.dueAt ? { at: step.dueAt.slice(0, 10), day: true } : null;
  if (step.key === "none") return null;
  return request.deadline
    ? { at: request.deadline.slice(0, 10), day: true }
    : null;
}

/** O prazo já passou? Por dia: vence no dia seguinte (Brasília). */
export function isOverdue(
  due: StepDue | null | undefined,
  now: Date,
  today: string,
): boolean {
  if (!due) return false;
  return due.day ? due.at < today : Date.parse(due.at) <= now.getTime();
}

/** O prazo mais próximo entre vários (o que vence primeiro). */
export function earliestDue(
  list: readonly (StepDue | null | undefined)[],
): StepDue | null {
  const start = (d: StepDue) =>
    d.day ? Date.parse(`${d.at}T23:59:59-03:00`) : Date.parse(d.at);
  return (
    list
      .filter((d): d is StepDue => !!d)
      .sort((a, b) => start(a) - start(b))[0] ?? null
  );
}

/** Uma pessoa que pode agir. O login (e-mail) só vai para quem pode vê-lo. */
export interface Person {
  id: string;
  name: string;
  login: string | null;
}

/** Quem age no passo, como a lista mostra. */
export interface Responsible {
  /** A parte no processo (Cliente, Wellmix, Fornecedor…). */
  party: TurnParty | null;
  /** Empresa do cliente ou do parceiro; funções da equipe Wellmix. */
  group: string | null;
  /** As pessoas que a pendência alcança (sem os administradores). */
  people: Person[];
  /** Wellmix: os administradores, que podem agir em toda etapa. */
  admins: Person[];
  /** Vários parceiros (cotação): cada um com o prazo e os logins. */
  partners: {
    id: string;
    name: string;
    dueAt: string | null;
    people: Person[];
  }[];
  /**
   * Falta atribuição: ninguém da equipe com a função (`function`), cliente
   * sem login que confirme (`login`), parceiro sem login (`partner_login`)
   * ou etapa sem responsável no fluxo (`flow`).
   */
  missing: null | "function" | "login" | "partner_login" | "flow";
  /**
   * Como resolver a falta, ali mesmo no balão (dono, 20/11/2026), para quem
   * pode resolver. Nulo ou ausente: sem botão.
   */
  fix?: ResponsibleFix | null;
}

/**
 * O botão que resolve a pendência de cadastro do balão "Quem pode agir"
 * (dono, 20/11/2026; docs/ORDER_LEVEL_LISTS.md, seção 10).
 */
export type ResponsibleFix =
  /**
   * Cliente sem nenhum login ativo: o formulário curto no balão (login,
   * nome e senha provisória já sugeridos) cria o acesso do cliente. Só o
   * administrador (gerar login é dele; docs/EQUIPE_ACESSOS.md, R5).
   */
  | {
      kind: "customer_login";
      requestId: string;
      customer: string | null;
      login: string;
      name: string;
      password: string;
    }
  /** Cliente com login, mas nenhum que confirme: escolher na encomenda. */
  | { kind: "choose_login"; href: string }
  /** Parceiro sem login ativo: criar o acesso no cadastro dele. */
  | {
      kind: "partner_login";
      partners: { id: string; name: string; href: string }[];
    }
  /** Ninguém da equipe com a função da etapa: Funções e acessos. */
  | { kind: "function"; href: string };

/** O que a regra do botão precisa saber (o servidor preenche). */
export interface FixDirectory {
  /** Gerar login (cliente e parceiro) e mexer nas funções: o administrador. */
  admin: boolean;
  /** Escolher o login com acesso na encomenda: a Wellmix. */
  wellmix: boolean;
  /** O cliente tem algum login ativo (mesmo que não confirme esta)? */
  customerHasLogin(customerId: string): boolean;
  /** O nome do cliente e o login, o nome e a senha provisória sugeridos. */
  customerSuggestion(customerId: string): {
    customer: string | null;
    login: string;
    name: string;
    password: string;
  };
  /** O parceiro (nome) e os logins ativos dele. */
  partner(partyId: string): { name: string; people: Person[] };
}

/** Acesso do parceiro no cadastro dele (Equipe Externa). */
export const partnerAccessHref = (partyId: string) =>
  `/app/parties/${encodeURIComponent(partyId)}#access`;

/** Funções e acessos da Equipe. */
export const FUNCTIONS_HREF = "/app/team?tab=functions";

/**
 * O botão de cada falta (nulo: sem botão para quem vê). `partnerIds`: os
 * parceiros do passo (cotação, solicitação ao fornecedor, amostragem).
 */
export function responsibleFix(
  r: Pick<Responsible, "missing" | "group">,
  ctx: { requestId: string; customerId: string; partnerIds: readonly string[] },
  dir: FixDirectory,
): ResponsibleFix | null {
  switch (r.missing) {
    case "login": {
      // O cliente já tem login (nenhum confirma esta): escolher na encomenda.
      if (dir.customerHasLogin(ctx.customerId))
        return dir.wellmix
          ? {
              kind: "choose_login",
              href: `/app/requests/${encodeURIComponent(ctx.requestId)}#requester`,
            }
          : null;
      if (!dir.admin) return null;
      const s = dir.customerSuggestion(ctx.customerId);
      return {
        kind: "customer_login",
        requestId: ctx.requestId,
        customer: s.customer ?? r.group,
        login: s.login,
        name: s.name,
        password: s.password,
      };
    }
    case "partner_login": {
      if (!dir.admin) return null;
      const partners = [...new Set(ctx.partnerIds)]
        .map((id) => ({ id, ...dir.partner(id) }))
        .filter((p) => !p.people.length)
        .map((p) => ({
          id: p.id,
          name: p.name,
          href: partnerAccessHref(p.id),
        }));
      return partners.length ? { kind: "partner_login", partners } : null;
    }
    case "function":
      return dir.admin ? { kind: "function", href: FUNCTIONS_HREF } : null;
    default:
      return null;
  }
}

/**
 * O responsável com o botão que resolve a falta, para quem pode resolver
 * (sem falta ou sem quem resolva: o mesmo responsável).
 */
export function withFix(
  r: Responsible | null,
  step: NextStep,
  request: { id: string; customerId: string },
  purchase: PurchaseProgress | null | undefined,
  dir: FixDirectory | null,
): Responsible | null {
  if (!r?.missing || !dir) return r;
  const fix = responsibleFix(
    r,
    {
      requestId: request.id,
      customerId: request.customerId,
      partnerIds: stepPartners(step.key, purchase).map((p) => p.supplierId),
    },
    dir,
  );
  return fix ? { ...r, fix } : r;
}

/** O que a lista precisa saber das pessoas (o servidor preenche). */
export interface PeopleDirectory {
  /** Equipe Wellmix ativa que passa a porta, sem os administradores. */
  team(
    gate: TaskGate,
    except?: ActionKey,
  ): {
    people: Person[];
    functions: string[];
  };
  /** Os administradores ativos. */
  admins(): Person[];
  /** Os logins do cliente que podem confirmar a venda desta encomenda. */
  confirmers(requestId: string): Person[];
  /** O nome do cliente. */
  customer(customerId: string): string | null;
  /** O parceiro (nome) e os logins ativos dele. */
  partner(partyId: string): { name: string; people: Person[] };
}

/** Quem age no passo da encomenda (nulo: nada a fazer). */
export function responsibleOf(
  step: NextStep,
  request: { id: string; customerId: string },
  purchase: PurchaseProgress | null | undefined,
  dir: PeopleDirectory,
): Responsible | null {
  const owner = stepOwner(step.key);
  if (!owner) return null;
  const base: Responsible = {
    party: step.who,
    group: null,
    people: [],
    admins: [],
    partners: [],
    missing: null,
  };
  switch (owner.kind) {
    case "customer": {
      const people = dir.confirmers(request.id);
      return {
        ...base,
        party: "customer",
        group: dir.customer(request.customerId),
        people,
        missing: people.length ? null : "login",
      };
    }
    case "missing":
      return {
        ...base,
        // Quem resolve: o administrador (login do cliente) ou a gestão.
        admins: dir.admins(),
        missing: owner.reason,
      };
    case "team": {
      const { people, functions } = dir.team(owner.gate, owner.except);
      return {
        ...base,
        party: "wellmix",
        group: functions.length ? functions.join(", ") : null,
        people,
        admins: dir.admins(),
        missing: people.length ? null : "function",
      };
    }
    case "partners": {
      const partners = stepPartners(step.key, purchase).map((p) => ({
        id: p.supplierId,
        dueAt: p.dueAt,
        ...dir.partner(p.supplierId),
      }));
      if (partners.length === 1) {
        const [only] = partners;
        return {
          ...base,
          group: only.name,
          people: only.people,
          missing: only.people.length ? null : "partner_login",
        };
      }
      return {
        ...base,
        partners,
        missing: !partners.length
          ? "flow"
          : partners.every((p) => !p.people.length)
            ? "partner_login"
            : null,
      };
    }
    case "order":
      return base;
  }
}

/** Chave para juntar passos iguais com os mesmos responsáveis. */
export function responsibleKey(r: Responsible | null): string {
  if (!r) return "";
  return [
    r.party ?? "",
    r.missing ?? "",
    r.group ?? "",
    r.people.map((p) => p.id).join(","),
    r.partners.map((p) => p.id).join(","),
  ].join("|");
}

/** Textos da 2ª linha (a tela traduz). */
export interface ResponsibleLabels {
  /** "Responsável não definido". */
  undefined: string;
  /** "{n} pessoas". */
  people: (n: number) => string;
  /** "{n} parceiros". */
  partners: (n: number) => string;
  /** O nome da parte ("Cliente", "Wellmix"). */
  party: (party: TurnParty) => string;
}

/**
 * Os logins de quem vai agir na vez do parceiro (dono, 24/11/2026;
 * docs/TURNS.md): o fornecedor (ou a trading) que responde a solicitação ou
 * envia a amostragem, à vista embaixo de quem age. Só o que quem vê pode
 * ver: `Person.login` vem preenchido só para o administrador. Na vez da
 * Wellmix ou do cliente, nada (a equipe e o cliente ficam no balão).
 */
export function partnerLogins(r: Responsible | null | undefined): string[] {
  if (
    !r ||
    !r.party ||
    r.party === "wellmix" ||
    r.party === "customer" ||
    r.party === "unassigned"
  )
    return [];
  const people = r.partners.length
    ? r.partners.flatMap((p) => p.people)
    : r.people;
  return [
    ...new Set(people.map((p) => p.login).filter((l): l is string => !!l)),
  ];
}

/**
 * A 2ª linha da Próxima ação: quem age e a empresa, equipe ou papel
 * ("Ana Costa · Cliente", "Comprador (3) · Wellmix", "3 parceiros ·
 * Fornecedor"). `warn`: falta atribuição (pendência de cadastro ou do fluxo).
 */
export function responsibleLine(
  r: Responsible,
  labels: ResponsibleLabels,
): { who: string; where: string | null; warn: boolean } {
  const where =
    r.party && r.party !== "unassigned" ? labels.party(r.party) : null;
  if (r.partners.length > 1)
    return {
      who: labels.partners(r.partners.length),
      where,
      warn: r.missing !== null,
    };
  if (r.people.length === 1)
    return { who: r.people[0].name, where, warn: false };
  if (r.people.length > 1) {
    // Equipe de uma função só: o nome dela e quantas pessoas; mais de uma
    // função, só a quantidade (os nomes ficam na informação complementar).
    // Cliente: quantos logins; parceiro: a empresa.
    const who =
      r.party === "wellmix" && r.group && !r.group.includes(",")
        ? `${r.group} (${r.people.length})`
        : r.party !== "wellmix" && r.party !== "customer" && r.group
          ? r.group
          : labels.people(r.people.length);
    return { who, where, warn: false };
  }
  // Parceiro conhecido sem login: a empresa, com o aviso.
  if (r.missing === "partner_login" && r.group)
    return { who: r.group, where, warn: true };
  return { who: labels.undefined, where: null, warn: true };
}

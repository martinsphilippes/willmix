import {
  LANE_KEYS,
  baseKeyOf,
  blockedBy,
  isSampleMediaKey,
  itemIdOf,
  laneTurnRole,
} from "./purchase-lanes";
import { partyOfRole, type TurnParty } from "./turn";
import type { Requirement, Role } from "./db/schema";

/*
 * Pedido, depois produto (dono, 05/12/2026: "não estamos respeitando os
 * padrões de visão no nível de pedido e depois produto para resolver produto
 * a produto"; docs/FLOW_MENU.md, seção de mesmo nome). Nos passos Material
 * de arte, Arte e Certificação, cada produto do pedido tem os seus itens (as
 * raias `<item>__<item do pedido>`): a lista do passo mostra uma linha por
 * pedido, o pedido mostra uma linha por produto com cada item numa coluna, e
 * o produto abre só o dele, como em Consulta.
 */

/** Os itens de cada produto, na ordem do passo. */
export const STEP_PRODUCT_LANES: Readonly<Record<string, readonly string[]>> = {
  // O pedido mínimo saiu da Embalagem (dono, 17/12/2026: "já é
  // obrigatoriamente preenchido na etapa de Book").
  "order/art-material": [
    LANE_KEYS.dieCut,
    LANE_KEYS.hdPhoto,
    LANE_KEYS.leadTime,
  ],
  // Artwork pronto (dono, 17/12/2026): o artwork, a arte com o selo e o
  // download do Supplier (a validação da Wellmix saiu, também dos antigos).
  "order/art": [LANE_KEYS.art, LANE_KEYS.artFinal, LANE_KEYS.artDownloaded],
  "order/certification": [LANE_KEYS.memorial, LANE_KEYS.certificate],
  // Pedido de amostras: as fotos e o vídeo da amostra e a aprovação da
  // Wellmix ou do GP (dono, 20/12/2026); cada coluna só aparece com o item.
  // A data da retirada e a foto das caixas saíram da tabela (dono,
  // 22/12/2026): ficam nos dados do pedido e na Montagem de caixas.
  "production/sample": [
    LANE_KEYS.samplePhotoBox,
    LANE_KEYS.samplePhotoOut,
    LANE_KEYS.samplePhotoScale,
    LANE_KEYS.samplePhotoWater,
    LANE_KEYS.samplePhotoPackage,
    LANE_KEYS.sampleVideo,
    LANE_KEYS.sampleReview,
  ],
};

/** Os itens por produto do passo; nulo nos passos sem produto. */
export const stepProductLanes = (stepId: string): readonly string[] | null =>
  STEP_PRODUCT_LANES[stepId] ?? null;

/**
 * Situação de um item do produto para quem vê: feito, devolvido, a fazer (é
 * dele e já pode), esperando outro item, pendente (de outra pessoa) ou sem o
 * item.
 */
export type LaneState =
  "done" | "rejected" | "todo" | "pending" | "waiting" | "none";

export function laneState(
  r: { status: string } | null | undefined,
  options: { mine: boolean; waiting: boolean },
): LaneState {
  if (!r) return "none";
  if (r.status === "done") return "done";
  if (options.waiting) return "waiting";
  if (r.status === "rejected") return options.mine ? "todo" : "rejected";
  return options.mine ? "todo" : "pending";
}

export const LANE_TONE: Record<
  LaneState,
  "success" | "danger" | "warning" | "info" | "neutral"
> = {
  done: "success",
  rejected: "danger",
  todo: "warning",
  pending: "info",
  waiting: "neutral",
  none: "neutral",
};

/** Os itens por produto do passo nos itens do pedido (chave da raia → item). */
export function laneRequirements<T extends { key: string }>(
  stepId: string,
  requirements: readonly T[],
): Map<string, Map<string, T>> {
  const lanes = stepProductLanes(stepId) ?? [];
  const out = new Map<string, Map<string, T>>();
  for (const r of requirements) {
    const item = itemIdOf(r.key);
    const base = baseKeyOf(r.key);
    if (!item || !lanes.includes(base)) continue;
    const row = out.get(item) ?? new Map<string, T>();
    row.set(base, r);
    out.set(item, row);
  }
  return out;
}

/** Quantos itens de cada raia estão feitos no pedido (para a lista do passo). */
export function laneProgress(
  stepId: string,
  requirements: readonly { key: string; status: string }[],
): { lane: string; done: number; total: number }[] {
  const byItem = laneRequirements(stepId, requirements);
  return (stepProductLanes(stepId) ?? []).flatMap((lane) => {
    let done = 0;
    let total = 0;
    for (const row of byItem.values()) {
      const r = row.get(lane);
      if (!r) continue;
      total++;
      if (r.status === "done") done++;
    }
    return total ? [{ lane, done, total }] : [];
  });
}

/*
 * O que o produto espera agora (dono, 05/12/2026: "quem está esperando o que
 * de quem?"): o primeiro item do passo ainda aberto, na ordem do passo. Se
 * ele ainda espera um item anterior (a arte espera o die cut e a foto em
 * alta do fornecedor; a arte final, a aprovação e o certificado), a vez é de
 * quem faz esse item anterior.
 *
 * Na Arte (dono, 17/12/2026), a ordem de cada produto é a do "Como este
 * passo anda": o material do fornecedor (die cut e foto em alta), o
 * briefing da Wellmix, a arte da agência, a validação da Wellmix e a arte
 * final da agência. Com o material na mão e o briefing por escrever, o
 * produto espera o briefing (a vez é da Wellmix); a arte e a arte final são
 * sempre da agência (`laneTurnRole`).
 */

/** A ação do briefing da Arte, antes da arte de cada produto. */
export const BRIEF_ACTION = "brief";

export interface ProductNow {
  /** done: tudo feito; todo: é de quem vê; with: está com outro; waiting: espera um item anterior. */
  state: "done" | "todo" | "with" | "waiting";
  /** Com quem está a vez. */
  party: TurnParty | null;
  /** O item a fazer agora (chave base: art, art_review, die_cut... ou "brief"). */
  action: string | null;
  /** O item foi devolvido e precisa ser refeito. */
  returned: boolean;
  /**
   * Onde o produto está na ordem do passo (0 = a primeira parte). O pedido
   * está onde o produto mais atrasado está (`summarizeNow`).
   */
  stage: number;
}

/**
 * Item que quem envia pode deixar em branco e que não segura o produto: a
 * foto da amostra na balança com água, "se houver".
 */
export const isOptionalLane = (r: {
  key: string;
  status: string;
  required?: boolean | null;
}) => r.required === false && r.status !== "done" && isSampleMediaKey(r.key);

type Req = {
  key: string;
  status: Requirement["status"];
  role: Role;
  required?: boolean | null;
};

export function productNow(
  lanes: readonly string[],
  row: ReadonlyMap<string, Req>,
  all: readonly Req[],
  options: {
    viewer: TurnParty | null;
    trading?: boolean;
    /**
     * Só na Arte: o briefing do pedido está escrito (nulo nos outros
     * passos, sem a parte do briefing).
     */
    briefWritten?: boolean | null;
  },
): ProductNow {
  const party = (r: Req) =>
    partyOfRole(laneTurnRole(r), { trading: options.trading });
  // Na Arte, o material do fornecedor e o briefing vêm antes das raias.
  const brief = options.briefWritten;
  const offset = brief === undefined || brief === null ? 0 : 2;
  for (const [index, lane] of lanes.entries()) {
    const r = row.get(lane);
    if (!r || r.status === "done" || isOptionalLane(r)) continue;
    const missing = blockedBy(r.key, [...all]);
    const blocker = missing.length
      ? (all.find((x) => x.key === missing[0]) ?? null)
      : null;
    // A arte que ainda espera o material está na primeira parte.
    const materialWait =
      offset > 0 &&
      lane === LANE_KEYS.art &&
      !!blocker &&
      !lanes.includes(baseKeyOf(blocker.key));
    if (blocker)
      return {
        state: "waiting",
        party: party(blocker),
        action: baseKeyOf(blocker.key),
        returned: blocker.status === "rejected",
        stage: materialWait ? 0 : index + offset,
      };
    // Material na mão e o briefing por escrever: o produto espera o
    // briefing da Wellmix antes da arte.
    if (
      offset > 0 &&
      lane === LANE_KEYS.art &&
      brief === false &&
      r.status === "pending"
    )
      return {
        state: options.viewer === "wellmix" ? "todo" : "with",
        party: "wellmix",
        action: BRIEF_ACTION,
        returned: false,
        stage: 1,
      };
    const who = party(r);
    return {
      state: who && who === options.viewer ? "todo" : "with",
      party: who,
      action: lane,
      returned: r.status === "rejected",
      stage: index + offset,
    };
  }
  return {
    state: "done",
    party: null,
    action: null,
    returned: false,
    stage: lanes.length + offset,
  };
}

/**
 * Ações que a lista resume por pedido ("Aprovar a arte (2)"), na ordem do
 * passo: primeiro o que os produtos mais atrasados esperam (dono,
 * 17/12/2026: "nem todos os itens estão com die cut e foto em alta
 * carregados pelo fornecedor para mudar com quem está"). O Status do pedido
 * é o da primeira linha. Na mesma parte, a vez de quem vê primeiro.
 */
export function summarizeNow(nows: readonly ProductNow[]): {
  party: TurnParty | null;
  action: string;
  state: ProductNow["state"];
  count: number;
  stage: number;
}[] {
  const out = new Map<
    string,
    {
      party: TurnParty | null;
      action: string;
      state: ProductNow["state"];
      count: number;
      stage: number;
    }
  >();
  for (const n of nows) {
    if (n.state === "done" || !n.action) continue;
    const key = `${n.state}|${n.party}|${n.action}`;
    const prev = out.get(key);
    if (prev) {
      prev.count++;
      prev.stage = Math.min(prev.stage, n.stage);
    } else
      out.set(key, {
        party: n.party,
        action: n.action,
        state: n.state,
        count: 1,
        stage: n.stage,
      });
  }
  const rank = { todo: 0, with: 1, waiting: 2, done: 3 } as const;
  return [...out.values()].sort(
    (a, b) => a.stage - b.stage || rank[a.state] - rank[b.state],
  );
}

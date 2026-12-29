import { describe, expect, it } from "vitest";
import {
  countryKey,
  listedPort,
  listedPortsOf,
  parsePortList,
  portKey,
  portsOfCountry,
} from "@/lib/ports";
import {
  DEFAULT_DESTINATION_PORTS,
  DEFAULT_ORIGIN_PORTS,
} from "@/lib/port-lists";

/*
 * Portos de embarque do país do fornecedor (dono, 23/11/2026): a lista da
 * cotação vem dos portos do vínculo produto × fornecedor do Sankhya.
 */
const port = (name: string, country: string) =>
  ({ port: name, country }) as never;

describe("portos por país", () => {
  const rows = [
    { sankhyaPorts: [port("NINGBO", "CHINA"), port("SHENZHEN", "CHINA")] },
    { sankhyaPorts: [port("NINGBO", "CHINA")] },
    { sankhyaPorts: [port("NHAVA SHEVA", "ÍNDIA")] },
    { sankhyaPorts: null },
    {},
  ];

  it("só os portos do país, sem repetir, do mais usado para o menos usado", () => {
    expect(portsOfCountry(rows, "CHINA")).toEqual(["NINGBO", "SHENZHEN"]);
    expect(portsOfCountry(rows, "ÍNDIA")).toEqual(["NHAVA SHEVA"]);
  });

  it("o país do cadastro em outra grafia ou sigla acha os mesmos portos", () => {
    expect(portsOfCountry(rows, "China")).toEqual(["NINGBO", "SHENZHEN"]);
    expect(portsOfCountry(rows, "CN")).toEqual(["NINGBO", "SHENZHEN"]);
    expect(portsOfCountry(rows, "India")).toEqual(["NHAVA SHEVA"]);
    expect(countryKey("  índia ")).toBe("INDIA");
  });

  it("país vazio ou sem porto cadastrado: lista vazia (o campo fica livre)", () => {
    expect(portsOfCountry(rows, null)).toEqual([]);
    expect(portsOfCountry(rows, "")).toEqual([]);
    expect(portsOfCountry(rows, "TURQUIA")).toEqual([]);
  });
});

describe("portsByCountry", () => {
  it("é o mesmo que portsOfCountry, país a país", async () => {
    const { portsByCountry } = await import("@/lib/ports");
    const rows = [
      {
        sankhyaPorts: [
          { port: "NINGBO", country: "CHINA" },
          { port: "SHENZHEN", country: "CN" },
        ],
      },
      {
        sankhyaPorts: [
          { port: "NINGBO", country: "China" },
          { port: "NHAVA SHEVA", country: "INDIA" },
        ],
      },
      { sankhyaPorts: null },
    ] as never;
    const index = portsByCountry(rows);
    expect(index.CHINA).toEqual(portsOfCountry(rows, "CHINA"));
    expect(index.INDIA).toEqual(["NHAVA SHEVA"]);
  });
});

describe("as listas de portos do Cesar (dono, 29/12/2026)", () => {
  const destinations = parsePortList(DEFAULT_DESTINATION_PORTS);
  const origins = parsePortList(DEFAULT_ORIGIN_PORTS);

  it("26 destinos no Brasil e 22 portos de embarque na China, sem perder nenhum", () => {
    expect(destinations).toHaveLength(26);
    expect(origins).toHaveLength(22);
    expect(listedPortsOf(origins, "CN")).toHaveLength(22);
    expect(listedPortsOf(origins, "Índia")).toEqual([]);
    expect(listedPortsOf(origins, null)).toEqual([]);
  });

  it("o nome curto e a sigla dos pedidos antigos acham o porto da lista", () => {
    for (const old of ["SANTOS", "Santos", "SSZ", "PORTO DE SANTOS, BRAZIL"])
      expect(listedPort(old, destinations)).toBe("Porto de Santos, Brazil");
    expect(listedPort("ITJ", destinations)).toBe("Porto de Itajaí, Brazil");
    expect(listedPort("NAVEGANTES", destinations)).toBe(
      "Porto de Navegantes (Portonave), Brazil",
    );
    expect(listedPort("NINGBO", origins)).toBe("NINGBO, China");
    // Na grafia do Sankhya, os dois que o dono incluiu.
    expect(listedPort("JIANGMEN", origins)).toBe("JIANGMEN, China");
    expect(listedPort("GAOSHA - GUANGDONG", origins)).toBe(
      "GAOSHA - GUANGDONG, China",
    );
  });

  it("fora da lista, fica o que está gravado", () => {
    expect(listedPort("NHAVA SHEVA", origins)).toBe("NHAVA SHEVA");
    expect(listedPort(null, origins)).toBeNull();
    expect(portKey("Shenzhen, Guangdong")).toBe("SHENZHEN GUANGDONG");
  });

  it("uma linha por porto, na grafia digitada, sem vazias nem repetidas", () => {
    expect(
      parsePortList(" Porto de Santos,Brazil \r\n\nSANTOS\nPorto de Itajaí, "),
    ).toEqual(["Porto de Itajaí", "Porto de Santos, Brazil"]);
    expect(parsePortList("")).toEqual([]);
  });
});

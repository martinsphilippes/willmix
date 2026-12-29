/*
 * As listas de portos do Cesar (dono, 29/12/2026), com a grafia da coluna
 * "Informações para o Portal" da planilha. São o padrão das Configurações
 * (`destinationPorts` e `originPorts`); o que for salvo lá vale por cima.
 */

/** Destino (POD): os portos do Brasil e o aeroporto de Guarulhos. */
export const DEFAULT_DESTINATION_PORTS = [
  "Porto de Maceió, Brazil",
  "Porto de Manaus, Brazil",
  "Porto de Ilhéus, Brazil",
  "Porto de Salvador, Brazil",
  "Porto de Fortaleza, Brazil",
  "Porto do Pecém, Brazil",
  "Porto de Vitória, Brazil",
  "Porto do Itaqui, Brazil",
  "Porto de Belém, Brazil",
  "Porto de Vila do Conde, Brazil",
  "Porto de Cabedelo, Brazil",
  "Porto de Recife, Brazil",
  "Porto de Suape, Brazil",
  "Porto de Paranaguá, Brazil",
  "Porto de Itaguaí (Sepetiba), Brazil",
  "Porto do Açu, Brazil",
  "Porto do Rio de Janeiro, Brazil",
  "Porto de Natal, Brazil",
  "Porto de Rio Grande, Brazil",
  "Porto de Imbituba, Brazil",
  "Porto de Itajaí, Brazil",
  "Porto de Itapoá, Brazil",
  "Porto de Navegantes (Portonave), Brazil",
  "Porto de São Francisco do Sul, Brazil",
  "Porto de Santos, Brazil",
  "Aeroporto de Guarulhos, Brazil",
].join("\n");

/**
 * Embarque (POL): os portos da China. GAOSHA e JIANGMEN não estão na planilha:
 * vêm dos vínculos do Sankhya e entraram por decisão do dono (29/12/2026).
 */
export const DEFAULT_ORIGIN_PORTS = [
  "CHIWAN, China",
  "CHONGQING, China",
  "DALIAN, China",
  "FUZHOU, China",
  "GAOSHA - GUANGDONG, China",
  "HONG KONG, China",
  "HUANGPU, China",
  "JIANGMEN, China",
  "LIANYUNGANG, China",
  "NANJING, China",
  "NANSHA, China",
  "NANTONG, China",
  "NINGBO, China",
  "QINGDAO, China",
  "SHANGHAI, China",
  "SHANTOU, China",
  "SHENZHEN, China",
  "SHEKOU, China",
  "YANTIAN, China",
  "TIANJIN, China",
  "XIAMEN, China",
  "XINGANG, China",
].join("\n");

/**
 * Dicionário do módulo "sankhya" (Integração Sankhya → SQL somente leitura e
 * o resultado das leituras; a aba Explorar dados saiu em 03/12/2026): mesmas
 * chaves em pt, en e zh.
 */
export const pt = {
  "sankhya.error": "O Sankhya recusou ({code}): {detail}",
  "sankhya.sql": "4. SQL (somente leitura)",
  "sankhya.sql.hint":
    "Um SELECT no banco do Sankhya (Oracle ou SQL Server, conforme o ERP). Nada que altere dados é aceito. Exige o usuário do gateway com acesso ao Explorador de banco.",
  "sankhya.sql.run": "Executar",
  "sankhya.rows.limited": "Mostrando {shown} de {total} linhas.",
  "sankhya.rows.none": "Nenhum registro.",
};

export const en: Record<keyof typeof pt, string> = {
  "sankhya.error": "Sankhya refused ({code}): {detail}",
  "sankhya.sql": "4. SQL (read only)",
  "sankhya.sql.hint":
    "A SELECT on the Sankhya database (Oracle or SQL Server, depending on the ERP). Nothing that changes data is accepted. The gateway user needs access to the Database Explorer.",
  "sankhya.sql.run": "Run",
  "sankhya.rows.limited": "Showing {shown} of {total} rows.",
  "sankhya.rows.none": "No records.",
};

export const zh: Record<keyof typeof pt, string> = {
  "sankhya.error": "Sankhya 拒绝（{code}）：{detail}",
  "sankhya.sql": "4. SQL（只读）",
  "sankhya.sql.hint":
    "在 Sankhya 数据库上执行 SELECT（Oracle 或 SQL Server，取决于 ERP）。不接受任何修改数据的语句。网关用户需要有数据库浏览器权限。",
  "sankhya.sql.run": "执行",
  "sankhya.rows.limited": "显示 {total} 行中的 {shown} 行。",
  "sankhya.rows.none": "没有记录。",
};

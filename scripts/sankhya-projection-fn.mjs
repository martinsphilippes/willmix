// Gera supabase/sankhya-projection-fn.sql: a função do banco que refaz o
// ensaio dos pedidos do Sankhya (o mesmo SQL de scripts/sankhya-projection.sql,
// sem o begin/commit), para a carga diária chamar sem ninguém rodar o script
// à mão (docs/SANKHYA_INTEGRACAO.md, seção 9.6). Uso:
//   node scripts/sankhya-projection-fn.mjs
import { readFileSync, writeFileSync } from "node:fs";

const source = readFileSync("scripts/sankhya-projection.sql", "utf8");
const body = source
  .split("\n")
  .filter((line) => !/^(begin|commit);\s*$/.test(line))
  .join("\n")
  .trim();
if (body.includes("$fn$")) throw new Error("o script usa $fn$");
// Dentro da função, o "delete" sem "where" pede a condição explícita.
const safeBody = body.replace(
  "delete from public.sankhya_projection;",
  "delete from public.sankhya_projection where true;",
);
if (safeBody === body) throw new Error("não achei o delete inicial do ensaio");

const sql = `-- GERADO por scripts/sankhya-projection-fn.mjs a partir de
-- scripts/sankhya-projection.sql. Não editar à mão.
create or replace function public.sankhya_projection_refresh()
returns jsonb
language plpgsql
security definer
set search_path = public
set statement_timeout = '15min'
as $fn$
begin
${safeBody}
  return jsonb_build_object(
    'orders', (select count(*) from public.sankhya_projection where kind = 'order'),
    'shipments', (select count(*) from public.sankhya_projection where kind = 'shipment'),
    'computedAt', now()
  );
end;
$fn$;
revoke all on function public.sankhya_projection_refresh() from public, anon, authenticated;
grant execute on function public.sankhya_projection_refresh() to service_role;

-- A carga diária pede o ensaio sem esperar por ele (a chamada do portal tem
-- 60 s): o agendador do banco (pg_cron) roda a função uma vez, logo em seguida.
create or replace function public.sankhya_projection_job()
returns void
language plpgsql
security definer
set search_path = public
set statement_timeout = '15min'
as $fn$
begin
  perform cron.unschedule('wellmix-sankhya-projection');
  perform public.sankhya_projection_refresh();
end;
$fn$;
revoke all on function public.sankhya_projection_job() from public, anon, authenticated;

create or replace function public.sankhya_projection_start()
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  perform cron.schedule(
    'wellmix-sankhya-projection',
    '5 seconds',
    'select public.sankhya_projection_job()'
  );
end;
$fn$;
revoke all on function public.sankhya_projection_start() from public, anon, authenticated;
grant execute on function public.sankhya_projection_start() to service_role;
`;
writeFileSync("supabase/sankhya-projection-fn.sql", sql);
console.log(
  `supabase/sankhya-projection-fn.sql (${sql.split("\n").length} linhas)`,
);

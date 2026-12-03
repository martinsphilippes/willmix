-- Limpeza dos parceiros de teste (dono, 03/12/2026; docs/EQUIPE_ACESSOS.md,
-- seção 3.1): a tabela de parceiros igual ao Sankhya, sem cadastros de teste.
--
-- Saem os 9 Fornecedores, Trading e Factory criados no portal sem código do
-- Sankhya: LU SI BAO, YI WEI, YI KAI, HAO QIAN MIRROR, MIN YAN (Fornecedor),
-- Nico Shi, Passinha, Philippe (Trading) e Gabriela (Factory). A agência, o
-- despachante, o GP e o OCP de teste com login ficam.
--
-- O que faz, numa transação só:
--   1. confere que os 9 cadastros são os esperados (nome, tipo, sem código);
--   2. copia para `backup_partners_20261203` (tabela, id, linha em jsonb) os
--      9 cadastros e toda linha de qualquer tabela do esquema public que cite
--      um dos ids (inclusive a auditoria, que fica como está);
--   3. apaga os vínculos que só existem por causa deles (produto ×
--      fornecedor, famílias, linhas atendidas);
--   4. confere que nenhuma outra tabela (fora a auditoria e as notificações)
--      ainda cita um dos ids; se citar, para tudo (nada é apagado);
--   5. apaga os 9 cadastros.
--
-- Em 03/12/2026 (leitura em produção): auditoria 15 linhas (fica), produto ×
-- fornecedor 1 linha (LU SI BAO, origem "quote"), nenhuma outra tabela.
--
-- Rodar no SQL editor do Supabase (projeto rokbtrvkzllowyqzcauq). NÃO
-- rodar sem a confirmação do dono.

begin;

create table if not exists public.backup_partners_20261203 (
  tbl text not null,
  id text,
  "row" jsonb not null,
  "backedUpAt" timestamptz not null default now()
);

do $$
declare
  ids text[] := array[
    'a323d996-74cd-4672-81a5-6b7ebae3b037', -- LU SI BAO (supplier)
    '8ff64bdd-fad5-47dd-b1c5-ea4f71d37e73', -- YI WEI (supplier)
    '402264a9-5372-4614-8386-ee9ce1c54142', -- YI KAI (supplier)
    '2d326061-4b06-4283-9b6d-c0929d3376ce', -- HAO QIAN MIRROR (supplier)
    'aef58441-928a-4767-ad3b-6aafefd48208', -- MIN YAN (supplier)
    '3ef08ab4-4504-4eae-8537-0910a644c951', -- Nico Shi (trading)
    '0fdd3d6c-0ef9-4d4c-8eef-4ce234a46326', -- Passinha (trading)
    '4270a8aa-8f39-426b-b584-bfe419bd2d83', -- Philippe (trading)
    '93a051a1-a2a0-40db-aa6e-d4c60462453e'  -- Gabriela (factory)
  ];
  re text;
  t text;
  n bigint;
  leftover text := '';
begin
  re := '(' || array_to_string(ids, '|') || ')';

  -- 1. Os cadastros são os esperados.
  select count(*) into n
    from public.parties
   where id = any(ids)
     and "sankhyaCode" is null
     and type in ('supplier', 'trading', 'factory', 'supplier_partner')
     and name in ('LU SI BAO', 'YI WEI', 'YI KAI', 'HAO QIAN MIRROR',
                  'MIN YAN', 'Nico Shi', 'Passinha', 'Philippe', 'Gabriela');
  if n <> 9 then
    raise exception 'esperava 9 cadastros de teste, achou %', n;
  end if;

  -- 2. Cópia: os cadastros e toda linha que cita um dos ids.
  for t in
    select table_name
      from information_schema.tables
     where table_schema = 'public'
       and table_type = 'BASE TABLE'
       and table_name not like 'backup%'
       and table_name not in ('sankhya_stage_rows', 'sankhya_projection')
     order by table_name
  loop
    execute format(
      'insert into public.backup_partners_20261203 (tbl, id, "row")
       select %L, to_jsonb(x)->>''id'', to_jsonb(x)
         from public.%I x
        where x::text ~ $1',
      t, t)
    using re;
  end loop;

  -- 3. Vínculos que só existem por causa deles.
  delete from public.product_suppliers where "supplierId" = any(ids);
  delete from public.party_families where "partyId" = any(ids);
  delete from public.supplier_lines where "supplierId" = any(ids);

  -- 4. Mais nada cita os ids (fora a auditoria, as notificações e o
  -- próprio cadastro).
  for t in
    select table_name
      from information_schema.tables
     where table_schema = 'public'
       and table_type = 'BASE TABLE'
       and table_name not like 'backup%'
       and table_name not in ('sankhya_stage_rows', 'sankhya_projection',
                              'audit_log', 'notifications', 'parties')
  loop
    execute format('select count(*) from public.%I x where x::text ~ $1', t)
      into n using re;
    if n > 0 then
      leftover := leftover || format('%s: %s; ', t, n);
    end if;
  end loop;
  -- Outro cadastro que cite um deles (ex.: matriz, grupo).
  select count(*) into n
    from public.parties x
   where not (x.id = any(ids)) and x::text ~ re;
  if n > 0 then
    leftover := leftover || format('parties (outros): %s; ', n);
  end if;
  if leftover <> '' then
    raise exception 'ainda há referências, nada foi apagado: %', leftover;
  end if;

  -- 5. Os cadastros.
  delete from public.parties where id = any(ids);
  get diagnostics n = row_count;
  raise notice 'apagados % cadastros de teste', n;
end
$$;

-- Conferência antes do commit: o que foi copiado, por tabela.
select tbl, count(*) from public.backup_partners_20261203 group by tbl order by tbl;

commit;

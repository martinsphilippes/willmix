-- Texto no idioma de quem escreveu (dono, 21/12/2026; docs/TRANSLATION.md,
-- "Nunca para o idioma de quem escreveu"): nada que vem do Sankhya nos
-- cadastros é traduzido para o português.
--
-- Marca cada texto dos cadastros do Sankhya em `text_translations` com
-- `model = 'own'`, `target = 'pt'`, `same = true`, pela mesma chave de
-- `ownTextKey` (src/lib/services/own-language.ts):
--   sha256("own\npt\n" + texto com os espaços juntados e as pontas aparadas),
--   os 32 primeiros caracteres em hexadecimal.
-- Só acrescenta (a marca que já existe fica). Roda todo dia depois da rodada
-- diária do Sankhya (pg_cron `wellmix-own-language`) e uma vez na publicação.

create or replace function public.own_language_refresh()
returns integer
language sql
security definer
set search_path = public
as $$
  with raw(x) as (
    select unnest(array[name, "legalName", "contactName", "economicGroupName",
                        city, address, notes, "paymentTermsNote", "bankName",
                        "bankBeneficiary", "bankAddress"])
      from parties where "sankhyaCode" is not null
    union all
    select unnest(array[name, specification, category, material, color, brand,
                        notes])
      from products where "sankhyaCode" is not null
    union all
    select name from product_lines where "sankhyaCode" is not null
    union all
    select name from product_families
    union all
    select unnest(array[name, "namePt"])
      from materials where "sankhyaCode" is not null
    union all
    select unnest(array[name, notes])
      from stock_locations where "sankhyaCode" is not null
    union all
    select unnest(array[name, notes])
      from payment_conditions where source = 'sankhya'
  ),
  texts as (
    select distinct btrim(regexp_replace(x, '\s+', ' ', 'g')) as t
      from raw
     where x is not null
  ),
  ins as (
    insert into text_translations (id, target, template, text, same, model)
    select left(encode(sha256(convert_to('own' || chr(10) || 'pt' || chr(10) || t, 'UTF8')), 'hex'), 32),
           'pt', t, null, true, 'own'
      from texts
     where length(t) between 2 and 4000
       and t ~ '[[:alpha:]]'
    on conflict (id) do nothing
    returning 1
  )
  select count(*)::integer from ins;
$$;

revoke all on function public.own_language_refresh() from public, anon, authenticated;

select cron.unschedule('wellmix-own-language')
 where exists (select 1 from cron.job where jobname = 'wellmix-own-language');
select cron.schedule('wellmix-own-language', '23 8 * * *',
                     'select public.own_language_refresh()');

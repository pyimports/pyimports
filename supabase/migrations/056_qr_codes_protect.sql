-- 056 — QR Codes protegidos (etiquetas impressas em massa)
--
-- Um QR protegido NUNCA pode ser excluído nem desprotegido — nem pelo painel,
-- nem pela service role, nem por SQL comum. O código já era imutável (055).
-- Ele continua podendo ser editado (nome, fotos, informações) e
-- ativado/desativado normalmente.
--
-- Para desproteger (só em caso extremo), rodar no SQL Editor, na mesma transação:
--   begin;
--   set local app.qr_unprotect = 'sim';
--   update qr_codes set is_protected = false where code = '<código>';
--   commit;

alter table public.qr_codes
  add column if not exists is_protected boolean not null default false;

create or replace function public.qr_codes_guard_protected()
returns trigger
language plpgsql
as $$
begin
  if tg_op = 'DELETE' then
    if old.is_protected then
      raise exception 'QR Code % é protegido (etiquetas impressas) e não pode ser excluído.', old.code
        using errcode = 'P0001';
    end if;
    return old;
  end if;

  if old.is_protected and not new.is_protected
     and coalesce(current_setting('app.qr_unprotect', true), '') <> 'sim' then
    raise exception 'QR Code % é protegido e não pode ser desprotegido pelo sistema.', old.code
      using errcode = 'P0001';
  end if;
  return new;
end;
$$;

drop trigger if exists qr_codes_guard_protected_del on public.qr_codes;
create trigger qr_codes_guard_protected_del
  before delete on public.qr_codes
  for each row execute function public.qr_codes_guard_protected();

drop trigger if exists qr_codes_guard_protected_upd on public.qr_codes;
create trigger qr_codes_guard_protected_upd
  before update of is_protected on public.qr_codes
  for each row execute function public.qr_codes_guard_protected();

-- Bloqueia também TRUNCATE na tabela (apagaria tudo de uma vez).
create or replace function public.qr_codes_block_truncate()
returns trigger
language plpgsql
as $$
begin
  raise exception 'TRUNCATE em qr_codes não é permitido (há QR Codes impressos).';
end;
$$;

drop trigger if exists qr_codes_no_truncate on public.qr_codes;
create trigger qr_codes_no_truncate
  before truncate on public.qr_codes
  for each statement execute function public.qr_codes_block_truncate();

-- QR do cliente — 1000+ etiquetas impressas.
update public.qr_codes set is_protected = true where code = 'empjs4bat3';

notify pgrst, 'reload schema';

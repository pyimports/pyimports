-- Central de QR Codes: páginas oficiais de produto acessadas pela câmera.
-- Cada registro tem um código curto FIXO (`code`) — é ele que vai no QR
-- (/qr/{code}) e nunca muda quando as informações são editadas.
create table if not exists public.qr_codes (
  id                uuid primary key default gen_random_uuid(),
  code              text not null unique check (code ~ '^[a-z0-9]{6,16}$'),
  product_name      text not null check (char_length(product_name) between 2 and 120),
  product_image_url text,
  brand_name        text check (brand_name is null or char_length(brand_name) <= 80),
  brand_logo_url    text,
  description       text check (description is null or char_length(description) <= 2000),
  info              jsonb not null default '[]'::jsonb,   -- [{ "label": "...", "value": "..." }]
  is_active         boolean not null default false,
  created_by        uuid,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now()
);

create index if not exists qr_codes_created_at_idx on public.qr_codes (created_at desc);

-- Só o servidor (service role) lê/escreve: RLS ligado e nenhuma policy pública.
alter table public.qr_codes enable row level security;

create or replace function public.qr_codes_touch() returns trigger language plpgsql as $$
begin new.updated_at := now(); return new; end $$;
drop trigger if exists qr_codes_touch on public.qr_codes;
create trigger qr_codes_touch before update on public.qr_codes
  for each row execute function public.qr_codes_touch();

-- O código é imutável: o QR impresso continua valendo depois de qualquer edição.
create or replace function public.qr_codes_lock_code() returns trigger language plpgsql as $$
begin
  if new.code is distinct from old.code then
    raise exception 'O código do QR não pode ser alterado';
  end if;
  return new;
end $$;
drop trigger if exists qr_codes_lock_code on public.qr_codes;
create trigger qr_codes_lock_code before update on public.qr_codes
  for each row execute function public.qr_codes_lock_code();

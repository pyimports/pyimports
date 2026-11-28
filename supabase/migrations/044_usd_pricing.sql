-- 044_usd_pricing.sql
-- Preços seguindo o dólar (trazido da Loja Ocampos).
--   • DESLIGADO: a loja fica exatamente como sempre (preços em reais).
--   • LIGADO: no momento em que liga, cada produto ganha um "valor-base em
--     dólar" calculado do preço em reais atual (preço ÷ cotação) — nada muda
--     de preço na hora. Depois, de hora em hora, a cotação nova é buscada e
--     o preço em reais acompanha: preço = valor-base em dólar × cotação.
--   • Cotação da loja = manual (se travada no admin) ou a comercial buscada
--     automaticamente, + margem % opcional.
--   • O cliente pode ver os preços em USD ou BRL (botão no header) — o
--     pagamento é sempre em reais.

CREATE TABLE IF NOT EXISTS public.usd_pricing_settings (
  id                 BOOLEAN PRIMARY KEY DEFAULT true CHECK (id),
  enabled            BOOLEAN     NOT NULL DEFAULT false,
  market_rate        NUMERIC,                 -- dólar comercial (última busca boa)
  rate_source        TEXT,
  rate_updated_at    TIMESTAMPTZ,
  manual_rate        NUMERIC CHECK (manual_rate IS NULL OR manual_rate > 0),
  margin_percent     NUMERIC CHECK (margin_percent IS NULL OR (margin_percent >= 0 AND margin_percent <= 100)),
  activated_at       TIMESTAMPTZ,
  last_applied_at    TIMESTAMPTZ,
  last_applied_count INTEGER,
  last_error         TEXT,
  last_error_at      TIMESTAMPTZ,
  updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
INSERT INTO public.usd_pricing_settings (id) VALUES (true) ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.usd_pricing_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.usd_pricing_settings FORCE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.usd_pricing_settings FROM PUBLIC, anon, authenticated;

-- Valor-base em dólar de cada preço do produto (NULL = não segue o dólar).
ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS usd_price_pix         NUMERIC,
  ADD COLUMN IF NOT EXISTS usd_price_card        NUMERIC,
  ADD COLUMN IF NOT EXISTS usd_price_promotional NUMERIC;

-- Cotação efetiva da loja (NULL quando ainda não há cotação nenhuma).
CREATE OR REPLACE FUNCTION public.usd_effective_rate()
RETURNS NUMERIC
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT COALESCE(manual_rate, market_rate) * (1 + COALESCE(margin_percent, 0) / 100)
  FROM public.usd_pricing_settings WHERE id
$$;

-- Grava o valor-base em dólar a partir do preço em reais ATUAL (sem mudar
-- preço nenhum). p_product_id NULL = todos. Usado ao ligar e sempre que o
-- admin salva um produto (o preço digitado vira a nova referência).
CREATE OR REPLACE FUNCTION public.sync_product_usd_base(p_product_id UUID DEFAULT NULL)
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_enabled BOOLEAN;
  v_rate NUMERIC;
  v_count INTEGER;
BEGIN
  SELECT enabled INTO v_enabled FROM public.usd_pricing_settings WHERE id;
  v_rate := public.usd_effective_rate();
  IF NOT COALESCE(v_enabled, false) OR v_rate IS NULL OR v_rate <= 0 THEN
    RETURN 0;
  END IF;

  UPDATE public.products SET
    usd_price_pix         = CASE WHEN price_pix > 0 THEN price_pix / v_rate END,
    usd_price_card        = CASE WHEN price_card > 0 THEN price_card / v_rate END,
    usd_price_promotional = CASE WHEN price_promotional > 0 THEN price_promotional / v_rate END
  WHERE p_product_id IS NULL OR id = p_product_id;
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

-- Aplica a cotação atual: preço em reais = valor-base em dólar × cotação.
-- Só grava o que realmente mudou. Retorna quantos produtos mudaram.
CREATE OR REPLACE FUNCTION public.apply_usd_pricing()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  v_enabled BOOLEAN;
  v_rate NUMERIC;
  v_count INTEGER;
BEGIN
  SELECT enabled INTO v_enabled FROM public.usd_pricing_settings WHERE id;
  v_rate := public.usd_effective_rate();
  IF NOT COALESCE(v_enabled, false) OR v_rate IS NULL OR v_rate <= 0 THEN
    RETURN 0;
  END IF;

  WITH calc AS (
    SELECT id,
      ROUND(usd_price_pix * v_rate, 2) AS n_pix,
      CASE WHEN usd_price_card IS NOT NULL THEN ROUND(usd_price_card * v_rate, 2) ELSE price_card END AS n_card,
      CASE WHEN usd_price_promotional IS NOT NULL THEN ROUND(usd_price_promotional * v_rate, 2) ELSE price_promotional END AS n_promo
    FROM public.products
    WHERE usd_price_pix IS NOT NULL
  )
  UPDATE public.products p SET
    price_pix         = c.n_pix,
    price_card        = c.n_card,
    price_promotional = c.n_promo,
    updated_at        = NOW()
  FROM calc c
  WHERE p.id = c.id
    AND (p.price_pix IS DISTINCT FROM c.n_pix
      OR p.price_card IS DISTINCT FROM c.n_card
      OR p.price_promotional IS DISTINCT FROM c.n_promo);
  GET DIAGNOSTICS v_count = ROW_COUNT;

  UPDATE public.usd_pricing_settings
     SET last_applied_at = NOW(), last_applied_count = v_count, updated_at = NOW()
   WHERE id;
  RETURN v_count;
END;
$$;

REVOKE ALL ON FUNCTION public.usd_effective_rate() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.sync_product_usd_base(UUID) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.apply_usd_pricing() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.usd_effective_rate() TO service_role;
GRANT EXECUTE ON FUNCTION public.sync_product_usd_base(UUID) TO service_role;
GRANT EXECUTE ON FUNCTION public.apply_usd_pricing() TO service_role;

-- ── Agendador: busca a cotação de hora em hora (minuto 5 de cada hora) ──
-- O banco chama a rota do site, que busca a cotação e atualiza os preços.
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

DO $$
BEGIN
  PERFORM cron.unschedule('pyimports-cotacao-dolar')
  WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'pyimports-cotacao-dolar');
END $$;

SELECT cron.schedule(
  'pyimports-cotacao-dolar',
  '5 * * * *',
  $cron$ SELECT net.http_get(url := 'https://pyimports.vercel.app/api/cron/usd-rate', timeout_milliseconds := 30000) $cron$
);

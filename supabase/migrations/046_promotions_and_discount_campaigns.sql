-- =============================================================================
-- 046_promotions_and_discount_campaigns.sql
-- Sistema de desconto igual ao da Loja Ocampos:
--   • promoção com prazo (início/fim opcionais) — cronômetro no card/página;
--   • "Área de Desconto" no admin: aplica um mesmo preço promocional + prazo
--     a vários produtos de uma vez (discount_campaigns);
--   • categoria virtual PROMOÇÕES (/promocoes) = todo produto com promoção
--     no ar agora.
--
-- MUDANÇA DE SIGNIFICADO: price_promotional deixa de ser o "preço anterior
-- riscado" e passa a ser o preço COM desconto, cobrado enquanto a promoção
-- estiver no ar (price_pix = preço original/estável, nunca mexido). Os
-- valores antigos de "preço anterior" (maiores que o Pix) são limpos aqui.
-- =============================================================================

ALTER TABLE products
  ADD COLUMN IF NOT EXISTS promotional_starts_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS promotional_ends_at   TIMESTAMPTZ;

COMMENT ON COLUMN products.price_promotional IS
  'Preço Pix COM desconto — vale enquanto promotional_active=true e dentro de promotional_starts_at/ends_at. price_pix é sempre o preço original.';
COMMENT ON COLUMN products.promotional_starts_at IS
  'Início opcional da promoção — antes disso o preço promocional não vale (promoção agendada).';
COMMENT ON COLUMN products.promotional_ends_at IS
  'Fim opcional da promoção — depois disso o preço volta ao normal sozinho.';

-- products usa GRANT SELECT por coluna pro anon (ver 001/008/009/010/015):
-- sem isso toda leitura pública de produtos quebra.
GRANT SELECT (promotional_starts_at, promotional_ends_at) ON TABLE products TO anon;
GRANT SELECT (promotional_starts_at, promotional_ends_at) ON TABLE products TO authenticated;

-- "Preço anterior" antigo (maior ou igual ao Pix) não é desconto no modelo novo.
UPDATE products
   SET price_promotional = NULL, usd_price_promotional = NULL, promotional_active = false
 WHERE price_promotional IS NOT NULL AND price_promotional >= price_pix;

-- ── Área de Desconto ────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS discount_campaigns (
  id                    UUID           PRIMARY KEY DEFAULT gen_random_uuid(),
  name                  TEXT           NOT NULL,
  price_pix_promotional NUMERIC(10, 2) NOT NULL CHECK (price_pix_promotional >= 0),
  active                BOOLEAN        NOT NULL DEFAULT true,
  starts_at             TIMESTAMPTZ,
  ends_at               TIMESTAMPTZ,
  created_at            TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
  updated_at            TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS discount_campaign_products (
  campaign_id UUID NOT NULL REFERENCES discount_campaigns(id) ON DELETE CASCADE,
  product_id  UUID NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  PRIMARY KEY (campaign_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_discount_campaign_products_product
  ON discount_campaign_products (product_id);

ALTER TABLE discount_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE discount_campaigns FORCE ROW LEVEL SECURITY;
ALTER TABLE discount_campaign_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE discount_campaign_products FORCE ROW LEVEL SECURITY;

-- Só admin (lido/escrito via service role nas Server Actions).
DROP POLICY IF EXISTS "admins gerenciam campanhas de desconto" ON discount_campaigns;
CREATE POLICY "admins gerenciam campanhas de desconto"
  ON discount_campaigns FOR ALL USING (is_admin()) WITH CHECK (is_admin());

DROP POLICY IF EXISTS "admins gerenciam produtos de campanhas de desconto" ON discount_campaign_products;
CREATE POLICY "admins gerenciam produtos de campanhas de desconto"
  ON discount_campaign_products FOR ALL USING (is_admin()) WITH CHECK (is_admin());

DROP TRIGGER IF EXISTS trg_discount_campaigns_updated_at ON discount_campaigns;
CREATE TRIGGER trg_discount_campaigns_updated_at
  BEFORE UPDATE ON discount_campaigns
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- ── Limpeza de promoção vencida (de 1 em 1 minuto) ──────────────────────────
-- Só cosmético: o preço já volta sozinho no instante em que o prazo vence
-- (isPromotionLive é uma leitura). Aqui só desliga o toggle e limpa o prazo
-- pra o admin não ver "Promoção ativa" com data no passado.
CREATE OR REPLACE FUNCTION public.revert_expired_promotions()
RETURNS INTEGER
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE v_count INTEGER;
BEGIN
  UPDATE public.products
     SET promotional_active = false, promotional_starts_at = NULL, promotional_ends_at = NULL
   WHERE promotional_active AND promotional_ends_at IS NOT NULL AND promotional_ends_at <= NOW();
  GET DIAGNOSTICS v_count = ROW_COUNT;
  RETURN v_count;
END;
$$;

DO $$
BEGIN
  PERFORM cron.unschedule('zelman-promocoes-vencidas')
   WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'zelman-promocoes-vencidas');
  PERFORM cron.schedule('zelman-promocoes-vencidas', '* * * * *', 'SELECT public.revert_expired_promotions()');
END $$;

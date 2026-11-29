-- 048 — Carrossel dos banners da home: passar sozinho, velocidade e efeito,
-- configuráveis em Admin → Banners. E a ordem dos banners deixa de empatar
-- (vários estavam com display_order = 0): renumera 0..n-1 mantendo a ordem atual.

ALTER TABLE store_settings_public
  ADD COLUMN IF NOT EXISTS banner_autoplay         boolean NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS banner_interval_seconds integer NOT NULL DEFAULT 5,
  ADD COLUMN IF NOT EXISTS banner_transition       text    NOT NULL DEFAULT 'slide';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_settings_public_banner_interval_chk') THEN
    ALTER TABLE store_settings_public
      ADD CONSTRAINT store_settings_public_banner_interval_chk CHECK (banner_interval_seconds BETWEEN 2 AND 30);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_settings_public_banner_transition_chk') THEN
    ALTER TABLE store_settings_public
      ADD CONSTRAINT store_settings_public_banner_transition_chk CHECK (banner_transition IN ('slide', 'fade'));
  END IF;
END $$;

GRANT SELECT (banner_autoplay, banner_interval_seconds, banner_transition)
  ON store_settings_public TO anon, authenticated;

WITH ordered AS (
  SELECT id, row_number() OVER (ORDER BY display_order, created_at, id) - 1 AS pos
  FROM home_banners
)
UPDATE home_banners b SET display_order = o.pos
FROM ordered o WHERE o.id = b.id AND b.display_order IS DISTINCT FROM o.pos;

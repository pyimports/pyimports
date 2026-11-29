-- 049 — Velocidade do movimento do carrossel (Admin → Banners):
-- fast = rápido, smooth = suave, very_smooth = bem suave.
ALTER TABLE store_settings_public
  ADD COLUMN IF NOT EXISTS banner_transition_speed text NOT NULL DEFAULT 'smooth';

DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'store_settings_public_banner_speed_chk') THEN
    ALTER TABLE store_settings_public
      ADD CONSTRAINT store_settings_public_banner_speed_chk CHECK (banner_transition_speed IN ('fast', 'smooth', 'very_smooth'));
  END IF;
END $$;

GRANT SELECT (banner_transition_speed) ON store_settings_public TO anon, authenticated;

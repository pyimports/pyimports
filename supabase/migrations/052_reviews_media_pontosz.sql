-- 052 — Avaliação pela "Minha conta" (pedido concluído), com fotos E vídeos,
-- e PontosZ: cada avaliação APROVADA pelo admin dá 10 pontos ao cliente.
-- (Como os pontos serão usados — desconto/brinde — fica pra depois.)

ALTER TABLE customer_reviews
  ADD COLUMN IF NOT EXISTS videos      text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS customer_id uuid REFERENCES customers(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS customer_reviews_customer_idx ON customer_reviews(customer_id);

-- Extrato de PontosZ (positivo = ganhou, negativo = usou). Saldo = soma.
CREATE TABLE IF NOT EXISTS customer_points (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  customer_id uuid NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  points      integer NOT NULL,
  reason      text NOT NULL,
  review_id   uuid UNIQUE REFERENCES customer_reviews(id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS customer_points_customer_idx ON customer_points(customer_id, created_at DESC);

ALTER TABLE customer_points ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS customer_points_admin_all ON customer_points;
CREATE POLICY customer_points_admin_all ON customer_points FOR ALL USING (is_admin()) WITH CHECK (is_admin());

-- Vídeos das avaliações (público, igual às fotos). Até 50 MB.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('customer-review-videos', 'customer-review-videos', true, 52428800,
        ARRAY['video/mp4','video/quicktime','video/webm','video/3gpp'])
ON CONFLICT (id) DO UPDATE SET public = true, file_size_limit = 52428800,
  allowed_mime_types = ARRAY['video/mp4','video/quicktime','video/webm','video/3gpp'];

DROP POLICY IF EXISTS customer_review_videos_public_read ON storage.objects;
CREATE POLICY customer_review_videos_public_read ON storage.objects
  FOR SELECT USING (bucket_id = 'customer-review-videos');

-- Fotos: aceita até 10 MB (fotos de celular).
UPDATE storage.buckets SET file_size_limit = 10485760 WHERE id = 'customer-review-images';

-- =============================================================================
-- 047_pix_direto_comprovante.sql
-- Sai o gateway de pagamento. O cliente paga um Pix direto na chave da loja
-- (QR Code + copia e cola gerados pelo próprio site, com o valor exato do
-- pedido), envia o COMPROVANTE (até 2 arquivos: print ou PDF) na página de
-- pagamento, e um admin aprova ou recusa no painel do pedido.
-- =============================================================================

-- Chave Pix da loja (lida só pelo servidor, via service role). pix_key e
-- pix_beneficiary_name já existiam (001), nunca usados; falta a cidade.
ALTER TABLE store_settings_private
  ADD COLUMN IF NOT EXISTS pix_key              TEXT,
  ADD COLUMN IF NOT EXISTS pix_beneficiary_name TEXT,
  ADD COLUMN IF NOT EXISTS pix_city             TEXT;

COMMENT ON COLUMN store_settings_private.pix_key IS 'Chave Pix que recebe os pagamentos (CPF, CNPJ, e-mail, telefone +55... ou chave aleatória).';
COMMENT ON COLUMN store_settings_private.pix_beneficiary_name IS 'Nome do recebedor que aparece no app do banco (até 25 caracteres, sem acento).';
COMMENT ON COLUMN store_settings_private.pix_city IS 'Cidade do recebedor (até 15 caracteres, sem acento).';

-- Comprovante de pagamento enviado pelo cliente.
ALTER TABLE orders
  ADD COLUMN IF NOT EXISTS payment_proof_files            JSONB       NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS payment_proof_status           TEXT        NOT NULL DEFAULT 'none',
  ADD COLUMN IF NOT EXISTS payment_proof_submitted_at     TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_proof_reviewed_at      TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS payment_proof_reviewed_by      UUID,
  ADD COLUMN IF NOT EXISTS payment_proof_rejection_reason TEXT;

ALTER TABLE orders DROP CONSTRAINT IF EXISTS orders_payment_proof_status_check;
ALTER TABLE orders ADD CONSTRAINT orders_payment_proof_status_check
  CHECK (payment_proof_status IN ('none', 'submitted', 'approved', 'rejected'));

COMMENT ON COLUMN orders.payment_proof_files IS 'Arquivos do comprovante: [{path, name, type, size}] no bucket private-documents.';
COMMENT ON COLUMN orders.payment_proof_status IS 'none = ainda não enviou; submitted = em análise; approved; rejected (cliente pode reenviar).';

CREATE INDEX IF NOT EXISTS idx_orders_payment_proof_submitted
  ON orders (payment_proof_submitted_at DESC) WHERE payment_proof_status = 'submitted';

-- 053 — Registro de todo e-mail que o site tenta mandar (Resend): enviado,
-- recusado pelo Resend ou pulado (sem RESEND_API_KEY configurada). Serve pra
-- responder "o e-mail não chegou" com uma consulta, e pra não mandar o mesmo
-- e-mail de status duas vezes.
CREATE TABLE IF NOT EXISTS email_logs (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind       text NOT NULL,          -- welcome, order_received, status_payment_confirmed, proof_rejected, ...
  to_email   text NOT NULL,
  subject    text NOT NULL,
  order_id   uuid REFERENCES orders(id) ON DELETE SET NULL,
  status     text NOT NULL CHECK (status IN ('sent', 'failed', 'skipped')),
  error      text,
  resend_id  text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS email_logs_order_kind_idx ON email_logs(order_id, kind);
CREATE INDEX IF NOT EXISTS email_logs_created_idx ON email_logs(created_at DESC);

ALTER TABLE email_logs ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS email_logs_admin_read ON email_logs;
CREATE POLICY email_logs_admin_read ON email_logs FOR SELECT USING (is_admin());

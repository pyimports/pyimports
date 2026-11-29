-- 051 — Admin oculto: a conta continua com acesso total, mas não aparece
-- na lista de usuários do painel (pros outros admins) e não deixa rastro
-- de identidade nas ações (ex.: quem aprovou o comprovante fica vazio).
--
-- Qual conta é oculta NÃO fica registrado aqui (pra não expor ninguém no
-- repositório): foi marcada direto no banco com
--   UPDATE admin_profiles SET is_hidden = true WHERE id = '<id da conta>';
ALTER TABLE admin_profiles
  ADD COLUMN IF NOT EXISTS is_hidden boolean NOT NULL DEFAULT false;

-- Limpa qualquer rastro já gravado de contas ocultas.
UPDATE orders SET payment_proof_reviewed_by = NULL
WHERE payment_proof_reviewed_by IN (SELECT id FROM admin_profiles WHERE is_hidden);

DELETE FROM audit_logs WHERE admin_id IN (SELECT id FROM admin_profiles WHERE is_hidden);

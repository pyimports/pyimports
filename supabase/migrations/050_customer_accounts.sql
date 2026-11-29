-- 050 — Conta do cliente (e-mail + senha) no site. O login usa o Supabase
-- Auth; customers.auth_user_id liga o cadastro do cliente à conta. Admin
-- continua sendo quem está em admin_profiles (is_admin()) — conta de cliente
-- não ganha nenhum acesso extra no banco (nenhuma policy usa só "logado").
ALTER TABLE customers
  ADD COLUMN IF NOT EXISTS auth_user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE UNIQUE INDEX IF NOT EXISTS customers_auth_user_id_key
  ON customers(auth_user_id) WHERE auth_user_id IS NOT NULL;

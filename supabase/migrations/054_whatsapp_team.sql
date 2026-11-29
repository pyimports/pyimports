-- 054 — Botão flutuante do WhatsApp igual Loja Ocampos: "tela de celular"
-- com grupos e equipe (Vendedoras / Gerência / Resp. Site), editável em
-- Admin → Configurações → WhatsApp.
--   whatsapp_team:   [{ "name", "role", "phone" (só dígitos c/ DDI), "tab": "vendedoras"|"gerencia"|"site" }]
--   whatsapp_groups: [{ "label", "inviteLink" (https://chat.whatsapp.com/...) }]
ALTER TABLE store_settings_public
  ADD COLUMN IF NOT EXISTS whatsapp_team   jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS whatsapp_groups jsonb NOT NULL DEFAULT '[]'::jsonb;

GRANT SELECT (whatsapp_team, whatsapp_groups) ON store_settings_public TO anon, authenticated;

-- Começa com o número atual da loja na aba Vendedoras (ninguém fica sem atendimento).
UPDATE store_settings_public
SET whatsapp_team = jsonb_build_array(jsonb_build_object(
  'name', 'Atendimento Zelman', 'role', 'Vendedora', 'phone', regexp_replace(whatsapp_number, '\D', '', 'g'), 'tab', 'vendedoras'))
WHERE lock = true AND whatsapp_team = '[]'::jsonb;

-- 045_order_number_zi_prefix.sql
-- Loja virou Zelman Import: número do pedido passa de PY00045 para ZI00001.
-- Os pedidos antigos foram todos apagados (2026-11-28), então a sequência
-- recomeça do 1 — o primeiro pedido novo será ZI00001.

CREATE OR REPLACE FUNCTION generate_order_number()
RETURNS TEXT LANGUAGE sql AS $$
  SELECT 'ZI' || LPAD(NEXTVAL('order_number_seq')::TEXT, 5, '0');
$$;

ALTER SEQUENCE order_number_seq RESTART WITH 1;

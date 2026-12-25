-- Atomic order codes. Existing KO###### values are preserved.
CREATE SEQUENCE IF NOT EXISTS "Order_code_seq";

DO $$
DECLARE
  max_code integer;
BEGIN
  SELECT COALESCE(MAX(CAST(SUBSTRING(code FROM 3) AS INTEGER)), 0)
    INTO max_code
  FROM "Order"
  WHERE code ~ '^KO[0-9]+$';

  IF max_code < 1 THEN
    PERFORM setval('"Order_code_seq"', 1, false);
  ELSE
    PERFORM setval('"Order_code_seq"', max_code, true);
  END IF;
END $$;

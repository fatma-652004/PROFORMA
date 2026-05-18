-- Minimal dev seed: one untreated F001 for director Bob (222222) so F001 appears on Rappels
-- when F001_REMINDERS_ALWAYS=true in backend/.env.
-- Run once in pgAdmin on database STIP (after seed_role_tables.sql if needed).

INSERT INTO nature (id_nature, name_nature)
VALUES ('NAT01', 'Management')
ON CONFLICT DO NOTHING;

INSERT INTO f001 (
  id_f001, id_emp, director_signature, superior_notice,
  f1_status, treated, year, natute
) VALUES (
  'F001-DEV-1', '222222', NULL, NULL,
  0, FALSE, 2026, 'NAT01'
)
ON CONFLICT (id_f001) DO UPDATE SET
  treated = FALSE,
  year = EXCLUDED.year,
  id_emp = EXCLUDED.id_emp;

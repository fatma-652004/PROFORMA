-- Original project roles: assign via director / training_manager / hr_manager tables.
-- Run in pgAdmin on database STIP. Then sign up (or log in again if profile already exists).

INSERT INTO employee (id_emp, name_emp, occupation, created_at)
VALUES
  ('111111', 'Alice Participant', 'Employé', NOW()),
  ('222222', 'Bob Directeur', 'Directeur', NOW()),
  ('333333', 'Claire Gestion', 'Gestionnaire formation', NOW()),
  ('444444', 'Diana RH', 'Chef RH', NOW())
ON CONFLICT (id_emp) DO NOTHING;

INSERT INTO director (id_emp) VALUES ('222222') ON CONFLICT DO NOTHING;
INSERT INTO training_manager (id_emp) VALUES ('333333') ON CONFLICT DO NOTHING;
INSERT INTO hr_manager (id_emp) VALUES ('444444') ON CONFLICT DO NOTHING;

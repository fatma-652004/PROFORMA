-- Demo seed from FORMATION export (FICHE PERSONNEL + FICHE SEMINAIRE).
-- ~10 employees + ~10 trainings; keeps test accounts 111111–444444.
-- Run in pgAdmin on database STIP (after tables exist).
-- Order: lookups → directions → departments → employees → trainings → participations → invitations.
-- Safe to re-run: uses ON CONFLICT DO NOTHING / DO UPDATE where noted.

BEGIN;

-- ── Lookups (types / nature / class / organisms from CSV) ─────────────────────
INSERT INTO type (id_type, name_type) VALUES
  ('TYPE01', 'Présentiel (défaut app)'),
  ('TYPE21', '2.1'),
  ('TYPE221', '2.2.2.1')
ON CONFLICT (id_type) DO NOTHING;

INSERT INTO nature (id_nature, name_nature) VALUES
  ('NAT01', 'Financement 1'),
  ('NAT02', 'Financement 2'),
  ('NAT03', 'Financement 3')
ON CONFLICT (id_nature) DO NOTHING;

INSERT INTO class (id_class, name_class) VALUES
  ('CLS01', 'Interne (défaut app)'),
  ('CLS_PROD', 'PROD'),
  ('CLS_MAINT', 'MAINTENANCE'),
  ('CLS_MGMT', 'MANAGEMENT'),
  ('CLS_SEC', 'SECURITE')
ON CONFLICT (id_class) DO NOTHING;

INSERT INTO organism (id_organism, name_organism, email_organism, organism_location) VALUES
  ('ORG01', 'Centre AMINE Formation', 'formation@amine.dz', 'Alger'),
  ('ORG_PIRELLI', 'PIRELLI', 'contact@pirelli.com', 'Italie'),
  ('ORG_SIGMA', 'SIGMA', 'contact@sigma.tn', 'M''saken'),
  ('ORG_CIFORE', 'CIFORE', 'contact@cifore.tn', 'Tunis'),
  ('ORG_CEOFI', 'CEOFI', 'contact@ceofi.tn', 'Tunis'),
  ('ORG_STIP', 'STIP Interne', 'formation@stip.local', 'Usine M''saken')
ON CONFLICT (id_organism) DO NOTHING;

-- ── Directions (grouping departments from CSV) ─────────────────────────────
INSERT INTO direction (id_direction, name_direction, direction_location) VALUES
  ('DIR_USINE', 'Direction Usine', 'Site 1'),
  ('DIR_GEN', 'Direction Générale', 'Siège'),
  ('DIR_FIN', 'Direction Financière', 'Siège'),
  ('DIR_COM', 'Direction Commerciale D.P.P.N', 'Site 2'),
  ('DIR_TECH', 'Centrale & Technique', 'Site 2'),
  ('DIR_RH', 'Direction RH / Administratif', 'Siège')
ON CONFLICT (id_direction) DO NOTHING;

-- ── Departments (from Intitulé département in CSV) ─────────────────────────
INSERT INTO department (id_department, name_department, id_manager, id_direction) VALUES
  ('DEPT_USINE', 'DIRECTION USINE', NULL, 'DIR_USINE'),
  ('DEPT_FIN', 'DIRECTION FINANCIERE', NULL, 'DIR_FIN'),
  ('DEPT_COM', 'DIRECTION COMMERCIALE  D.P.P.N', NULL, 'DIR_COM'),
  ('DEPT_CT', 'CENTRALE TERMIQUE', NULL, 'DIR_TECH'),
  ('DEPT_PARC', 'PARC AUTOS', NULL, 'DIR_TECH'),
  ('DEPT_LAB', 'LABORATOIRE', NULL, 'DIR_TECH'),
  ('DEPT_RH', 'SERVICE ADMINISTRATIFS (D.R.H)', NULL, 'DIR_RH'),
  ('DEPT_TRANSIT', 'TRANSIT', NULL, 'DIR_USINE'),
  ('DEPT_ACHATS', 'DIRECTION DES ACHATS', NULL, 'DIR_GEN'),
  ('DEPT_GEN', 'DIRECTION GENERALE', NULL, 'DIR_GEN')
ON CONFLICT (id_department) DO NOTHING;

-- ── Test role employees (111111–444444) ────────────────────────────────────
INSERT INTO employee (id_emp, name_emp, occupation, id_superior, id_department, id_direction, created_at)
VALUES
  ('111111', 'Alice Participant', 'Employé', '000022', 'DEPT_USINE', 'DIR_USINE', NOW()),
  ('222222', 'Bob Directeur', 'Directeur', NULL, 'DEPT_USINE', 'DIR_USINE', NOW()),
  ('333333', 'Claire Gestion', 'Gestionnaire formation', NULL, 'DEPT_USINE', 'DIR_USINE', NOW()),
  ('444444', 'Diana RH', 'Chef RH', NULL, 'DEPT_RH', 'DIR_RH', NOW())
ON CONFLICT (id_emp) DO UPDATE SET
  name_emp = EXCLUDED.name_emp,
  occupation = EXCLUDED.occupation,
  id_superior = EXCLUDED.id_superior,
  id_department = EXCLUDED.id_department,
  id_direction = EXCLUDED.id_direction;

INSERT INTO director (id_emp) VALUES ('222222') ON CONFLICT DO NOTHING;
INSERT INTO training_manager (id_emp) VALUES ('333333') ON CONFLICT DO NOTHING;
INSERT INTO hr_manager (id_emp) VALUES ('444444') ON CONFLICT DO NOTHING;

UPDATE department SET id_manager = '000022' WHERE id_department = 'DEPT_USINE';

-- ── 10 personnel rows from FICHE PERSONNEL (matricule = 6 chiffres) ─────────
INSERT INTO employee (id_emp, name_emp, occupation, id_superior, id_department, id_direction, created_at)
VALUES
  ('000005', 'MEKKI MOHAMED', 'AGENT TECHNIQUE', '000022', 'DEPT_USINE', 'DIR_USINE', NOW()),
  ('000022', 'HAMILA FAYCAL', 'DIRECTEUR USINE', NULL, 'DEPT_USINE', 'DIR_USINE', NOW()),
  ('000031', 'KOUADA ABDERRAHMAN', 'DIRECTEUR USINE', NULL, 'DEPT_USINE', 'DIR_USINE', NOW()),
  ('000074', 'AFRIT HABIB', 'SOUS DIRECTEUR', '000071', 'DEPT_FIN', 'DIR_FIN', NOW()),
  ('000092', 'YOUSSEF HABIB', 'DIRECTEUR USINE', '000022', 'DEPT_USINE', 'DIR_USINE', NOW()),
  ('000100', 'JARRAR JALEL B ALI', 'ELECTR. INSTRUMENTIS', '000022', 'DEPT_CT', 'DIR_TECH', NOW()),
  ('000036', 'BAYA ADEL', 'CHEF DE SECTION', '000022', 'DEPT_PARC', 'DIR_TECH', NOW()),
  ('000060', 'BOUHLEL LOTFI', 'CHEF DE SERVICE', '000022', 'DEPT_RH', 'DIR_RH', NOW()),
  ('000085', 'GHAZZEH ABDELKADER', 'SOUS DIRECTEUR', '000022', 'DEPT_LAB', 'DIR_TECH', NOW()),
  ('000106', 'ROUIS NACEUR', 'SOUS DIRECTEUR', '000022', 'DEPT_COM', 'DIR_COM', NOW())
ON CONFLICT (id_emp) DO UPDATE SET
  name_emp = EXCLUDED.name_emp,
  occupation = EXCLUDED.occupation,
  id_superior = EXCLUDED.id_superior,
  id_department = EXCLUDED.id_department,
  id_direction = EXCLUDED.id_direction;

-- DG referenced by 000074 (from CSV row 0071)
INSERT INTO employee (id_emp, name_emp, occupation, id_superior, id_department, id_direction, created_at)
VALUES ('000071', 'SKHIRI FAOUZI', 'DIRECTEUR CENTRAL', NULL, 'DEPT_GEN', 'DIR_GEN', NOW())
ON CONFLICT (id_emp) DO NOTHING;

-- ── 10 formations from FICHE SEMINAIRE ─────────────────────────────────────
INSERT INTO training (
  id_action, id_type, id_nature, id_class, id_organism,
  start_date, end_date, action_location, action_theme, action_desc
) VALUES
  ('ACT-2008-001A', 'TYPE21', 'NAT02', 'CLS_PROD', 'ORG_SIGMA',
   '2008-10-13', '2008-10-15', 'Salle de formation Usine M''saken',
   'La fonction de l''agent de maitrise dans l''entreprise',
   'Programme horodaté — agent de maîtrise'),
  ('ACT-1997-001', 'TYPE221', 'NAT03', 'CLS_MAINT', 'ORG_PIRELLI',
   '1997-09-14', '1997-09-28', 'Italie',
   'Complément de formation chez PIRELLI', 'Cours théoriques et TP'),
  ('ACT-1998-001', 'TYPE221', 'NAT03', 'CLS_MAINT', 'ORG_PIRELLI',
   '1998-09-21', '1998-09-25', 'Italie',
   'Complément de formation chez Pirelli', 'Cours théoriques et TP'),
  ('ACT-1995-001A', 'TYPE221', 'NAT01', 'CLS01', 'ORG_CIFORE',
   '1995-10-10', '1995-10-13', 'Tunis',
   'Technologie entretien équipements frigorifiques', 'Maintenance frigorifique'),
  ('ACT-1996-001A', 'TYPE221', 'NAT01', 'CLS_MAINT', 'ORG_CEOFI',
   '1996-09-23', '1996-09-27', 'TUNIS',
   'Mécanique des vehicules poids lourds', 'Mécanique PL'),
  ('ACT-1984-001A', 'TYPE221', 'NAT03', 'CLS_MAINT', 'ORG_PIRELLI',
   '1984-10-11', '1984-10-12', 'Italie',
   'Formation secteur/produit et essais', 'Formation produit'),
  ('ACT-1989-001A', 'TYPE221', 'NAT03', 'CLS_MAINT', 'ORG_PIRELLI',
   '1989-06-26', '1989-07-08', 'Italie',
   'Complément de formation', 'Complément Pirelli'),
  ('ACT-2024-001', 'TYPE01', 'NAT02', 'CLS_MGMT', 'ORG_STIP',
   '2024-06-10', '2024-06-12', 'Usine M''saken',
   'Management opérationnel', 'Formation interne management'),
  ('ACT-2025-001', 'TYPE01', 'NAT02', 'CLS_SEC', 'ORG_STIP',
   '2025-03-15', '2025-03-16', 'Usine M''saken',
   'Sécurité industrielle', 'Sensibilisation sécurité'),
  ('ACT-2026-001', 'TYPE01', 'NAT02', 'CLS_PROD', 'ORG_STIP',
   '2026-09-01', '2026-09-03', 'Usine M''saken',
   'Qualité et process — session démo', 'Formation à venir pour convocations / plan')
ON CONFLICT (id_action) DO UPDATE SET
  id_type = EXCLUDED.id_type,
  id_nature = EXCLUDED.id_nature,
  id_class = EXCLUDED.id_class,
  id_organism = EXCLUDED.id_organism,
  start_date = EXCLUDED.start_date,
  end_date = EXCLUDED.end_date,
  action_location = EXCLUDED.action_location,
  action_theme = EXCLUDED.action_theme,
  action_desc = EXCLUDED.action_desc;

-- ── Participations (history + demo convocation targets) ─────────────────────
INSERT INTO participate (id_participation, id_emp, id_superior, id_action) VALUES
  ('PART-000005-2008', '000005', '000022', 'ACT-2008-001A'),
  ('PART-111111-2024', '111111', '222222', 'ACT-2024-001'),
  ('PART-111111-2025', '111111', '222222', 'ACT-2025-001'),
  ('PART-000100-1996', '000100', '000022', 'ACT-1996-001A'),
  ('PART-000085-1995', '000085', '000022', 'ACT-1995-001A')
ON CONFLICT (id_participation) DO NOTHING;

-- ── Training invitations (convocations) ────────────────────────────────────
INSERT INTO training_invitation (
  id_training_invitation, id_emp, id_action, id_participation, invitation_status
) VALUES
  ('INV-111111-2026', '111111', 'ACT-2026-001', NULL, 'pending'),
  ('INV-000005-2026', '000005', 'ACT-2026-001', NULL, 'pending'),
  ('INV-000100-2026', '000100', 'ACT-2026-001', NULL, 'pending')
ON CONFLICT (id_training_invitation) DO UPDATE SET
  invitation_status = EXCLUDED.invitation_status;

COMMIT;

-- After run:
-- 1. Sign in with 111111 / 222222 / 333333 / 444444 (profiles unchanged).
-- 2. Plan formation (Alice): participations + future ACT-2026-001 via invitation.
-- 3. Gestion convocations: pending invites for ACT-2026-001.
-- 4. Optional: run seed_f001_dev.sql for Bob F001 rappel.

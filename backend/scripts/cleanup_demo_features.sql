-- One-time cleanup: removes rows inserted by the old seed_demo_features.sql script.
-- Run in pgAdmin on database STIP after deleting that seed file from the repo.
-- Does NOT remove employees 111111–444444 or lookup rows (TYPE01, NAT01, ORG01, etc.).

-- F008 evaluations and form
DELETE FROM acquired_skills_evaluation WHERE id_f008 = 'F008-DEMO-1';
DELETE FROM transfer_evaluation WHERE id_f008 = 'F008-DEMO-1';
DELETE FROM relevance_evaluation WHERE id_f008 = 'F008-DEMO-1';
DELETE FROM f008 WHERE id_f008 = 'F008-DEMO-1';

-- F004 responses and form
DELETE FROM participant_response WHERE id_f004 = 'F004-DEMO-1';
DELETE FROM superior_response WHERE id_f004 = 'F004-DEMO-1';
DELETE FROM f004 WHERE id_f004 = 'F004-DEMO-1';

-- F001 and suggestions
DELETE FROM training_suggestion WHERE id_f001 = 'F001-DEMO-1';
DELETE FROM f001 WHERE id_f001 = 'F001-DEMO-1';

-- Convocation
DELETE FROM training_invitation WHERE id_training_invitation = 'INV-DEMO-1';

-- Participations then trainings
DELETE FROM participate WHERE id_participation IN ('PART-F004', 'PART-F008');
DELETE FROM training WHERE id_action IN ('ACT-F004', 'ACT-F008', 'ACT-FUTURE');

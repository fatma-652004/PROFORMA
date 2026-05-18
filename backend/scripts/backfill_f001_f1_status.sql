-- One-time: director-submitted F001 rows awaiting RH review
UPDATE f001
SET f1_status = 1
WHERE treated = TRUE
  AND (f1_status IS NULL OR f1_status = 0);

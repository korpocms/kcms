-- Sample members with accounts for the local development environment
-- only. Never load it into a real installation.
--
-- Loads four Bundesbrüder, each with an account and the password
-- probe-passwort-2026:
--   fux@example.test         Fux
--   bursch@example.test      Bursch
--   senior@example.test      Bursch, Senior of the current semester
--   fuchsmajor@example.test  Bursch, Fuchsmajor of the current semester
--
-- The statuses Fux and Bursch, the positions Senior and Fuchsmajor, and a
-- semester that includes today are reused by name or date if they exist.
-- Running it again changes nothing.

SET @now = UTC_TIMESTAMP();
SET @password = '$argon2id$v=19$m=65536,t=4,p=1$My4zeVdDaC8zSjlOck95RA$NPIezy53AKWduwTLzBCiDBc7spzT4/VoCouEZAtCGRA';

INSERT INTO members_status (id, display_name, sort_order, is_member)
SELECT '5a3e0000-0000-4000-8000-000000000001', 'Fux', COALESCE(MAX(sort_order) + 1, 0), 1 FROM members_status
HAVING SUM(display_name = 'Fux') = 0 OR COUNT(*) = 0;
INSERT INTO members_status (id, display_name, sort_order, is_member)
SELECT '5a3e0000-0000-4000-8000-000000000002', 'Bursch', COALESCE(MAX(sort_order) + 1, 0), 1 FROM members_status
HAVING SUM(display_name = 'Bursch') = 0 OR COUNT(*) = 0;
SET @fux = (SELECT id FROM members_status WHERE display_name = 'Fux' ORDER BY sort_order LIMIT 1);
SET @bursch = (SELECT id FROM members_status WHERE display_name = 'Bursch' ORDER BY sort_order LIMIT 1);

INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge)
SELECT '5a3e0000-0000-4000-8000-000000000011', 'Senior', COALESCE(MAX(sort_order) + 1, 0), 'x', 1 FROM semesters_position
HAVING SUM(display_name = 'Senior') = 0 OR COUNT(*) = 0;
INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge)
SELECT '5a3e0000-0000-4000-8000-000000000012', 'Fuchsmajor', COALESCE(MAX(sort_order) + 1, 0), 'FM', 1 FROM semesters_position
HAVING SUM(display_name = 'Fuchsmajor') = 0 OR COUNT(*) = 0;
SET @senior = (SELECT id FROM semesters_position WHERE display_name = 'Senior' ORDER BY sort_order LIMIT 1);
SET @fuchsmajor = (SELECT id FROM semesters_position WHERE display_name = 'Fuchsmajor' ORDER BY sort_order LIMIT 1);

-- A semester of half a year around today, unless one includes today.
-- It may overlap neighbouring semesters, which the app would refuse.
INSERT INTO semesters_semester (id, display_name, starts_on, ends_on)
SELECT '5a3e0000-0000-4000-8000-000000000021', 'Probesemester', CURDATE() - INTERVAL 1 MONTH, CURDATE() + INTERVAL 5 MONTH FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM semesters_semester WHERE starts_on <= CURDATE() AND ends_on >= CURDATE());
SET @semester = (SELECT id FROM semesters_semester WHERE starts_on <= CURDATE() AND ends_on >= CURDATE() LIMIT 1);

INSERT IGNORE INTO access_user (id, email, display_name, password_hash, created_at) VALUES
    ('5a3e0000-0000-4000-8000-000000000031', 'fux@example.test', 'Felix Neumann', @password, @now),
    ('5a3e0000-0000-4000-8000-000000000032', 'bursch@example.test', 'Bernd Bauer', @password, @now),
    ('5a3e0000-0000-4000-8000-000000000033', 'senior@example.test', 'Simon Seidel', @password, @now),
    ('5a3e0000-0000-4000-8000-000000000034', 'fuchsmajor@example.test', 'Moritz Fischer', @password, @now);

INSERT IGNORE INTO members_member (id, first_name, last_name, user_ref, created_at) VALUES
    ('5a3e0000-0000-4000-8000-000000000041', 'Felix', 'Neumann', '5a3e0000-0000-4000-8000-000000000031', @now),
    ('5a3e0000-0000-4000-8000-000000000042', 'Bernd', 'Bauer', '5a3e0000-0000-4000-8000-000000000032', @now),
    ('5a3e0000-0000-4000-8000-000000000043', 'Simon', 'Seidel', '5a3e0000-0000-4000-8000-000000000033', @now),
    ('5a3e0000-0000-4000-8000-000000000044', 'Moritz', 'Fischer', '5a3e0000-0000-4000-8000-000000000034', @now);

-- Every Bursch was a Fux the year before.
INSERT IGNORE INTO members_member_status (id, member_id, status_id, since) VALUES
    ('5a3e0000-0000-4000-8000-000000000051', '5a3e0000-0000-4000-8000-000000000041', @fux, CURDATE() - INTERVAL 2 MONTH),
    ('5a3e0000-0000-4000-8000-000000000052', '5a3e0000-0000-4000-8000-000000000042', @fux, CURDATE() - INTERVAL 26 MONTH),
    ('5a3e0000-0000-4000-8000-000000000053', '5a3e0000-0000-4000-8000-000000000042', @bursch, CURDATE() - INTERVAL 14 MONTH),
    ('5a3e0000-0000-4000-8000-000000000054', '5a3e0000-0000-4000-8000-000000000043', @fux, CURDATE() - INTERVAL 38 MONTH),
    ('5a3e0000-0000-4000-8000-000000000055', '5a3e0000-0000-4000-8000-000000000043', @bursch, CURDATE() - INTERVAL 26 MONTH),
    ('5a3e0000-0000-4000-8000-000000000056', '5a3e0000-0000-4000-8000-000000000044', @fux, CURDATE() - INTERVAL 38 MONTH),
    ('5a3e0000-0000-4000-8000-000000000057', '5a3e0000-0000-4000-8000-000000000044', @bursch, CURDATE() - INTERVAL 26 MONTH);

INSERT IGNORE INTO semesters_assignment (semester_id, position_id, member_ref) VALUES
    (@semester, @senior, '5a3e0000-0000-4000-8000-000000000043'),
    (@semester, @fuchsmajor, '5a3e0000-0000-4000-8000-000000000044');

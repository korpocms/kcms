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
-- Then adds 30 members without accounts in every kind of status, among
-- them the Damenflor and Verkehrsgäste, which do not count as member, a
-- Bursch who left, and an Alter Herr who died.
--
-- Finally adds events (PRD 007): public and internal ones, a weekly
-- Stammtisch, a cancelled one, and one at 20:15 c.t.
-- Fuxen, Burschen, Inaktive Burschen, and Alte Herren may see internal
-- events; the Senior may manage them. Everyone sees the public ones.
--
-- It also fills in profiles, KV numbers, the Bierfamilie, emergency
-- contacts, offices of this and the previous semester, registration
-- requests, and more events (monthly, every other week, daily).
-- Profile pictures are files, not rows: docker/dev/load-sample-data.sh
-- loads this file and copies them from docker/dev/sample-photos/.
--
-- It names the Verbindung, unless a name is set already.
--
-- The statuses Fux and Bursch, the positions Senior and Fuchsmajor, and a
-- semester that includes today are reused by name or date if they exist.
-- Running it again changes nothing.

SET @now = UTC_TIMESTAMP();

-- The name of the Verbindung, unless one was set on purpose.
INSERT INTO association (id, name, updated_at) VALUES (1, 'K.St.V. Beispielia Münster', @now)
ON DUPLICATE KEY UPDATE name = COALESCE(name, VALUES(name));
SET @password = '$argon2id$v=19$m=65536,t=4,p=1$My4zeVdDaC8zSjlOck95RA$NPIezy53AKWduwTLzBCiDBc7spzT4/VoCouEZAtCGRA';

INSERT INTO members_status (id, display_name, sort_order)
SELECT '5a3e0000-0000-4000-8000-000000000001', 'Fux', COALESCE(MAX(sort_order) + 1, 0) FROM members_status
HAVING SUM(display_name = 'Fux') = 0 OR COUNT(*) = 0;
INSERT INTO members_status (id, display_name, sort_order)
SELECT '5a3e0000-0000-4000-8000-000000000002', 'Bursch', COALESCE(MAX(sort_order) + 1, 0) FROM members_status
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

-- A semester that started a month ago, unless one has started by today.
-- A semester lasts until the next one starts, so the latest start by
-- today is the current semester.
INSERT INTO semesters_semester (id, display_name, starts_on)
SELECT '5a3e0000-0000-4000-8000-000000000021', 'Probesemester', CURDATE() - INTERVAL 1 MONTH FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM semesters_semester WHERE starts_on <= CURDATE());
SET @semester = (SELECT id FROM semesters_semester WHERE starts_on <= CURDATE() ORDER BY starts_on DESC LIMIT 1);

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

-- More members without accounts, so lists and the member grid have
-- something to show: Fuxen, Burschen, Inaktive Burschen, Alte Herren, the
-- Damenflor and Verkehrsgäste, and one member without a status.

INSERT INTO members_status (id, display_name, sort_order)
SELECT '5a3e0000-0000-4000-8001-000000000001', 'Inaktiver Bursch', COALESCE(MAX(sort_order) + 1, 0) FROM members_status
HAVING SUM(display_name = 'Inaktiver Bursch') = 0 OR COUNT(*) = 0;
INSERT INTO members_status (id, display_name, sort_order)
SELECT '5a3e0000-0000-4000-8001-000000000002', 'Alter Herr', COALESCE(MAX(sort_order) + 1, 0) FROM members_status
HAVING SUM(display_name = 'Alter Herr') = 0 OR COUNT(*) = 0;
INSERT INTO members_status (id, display_name, sort_order)
SELECT '5a3e0000-0000-4000-8001-000000000003', 'Damenflor', COALESCE(MAX(sort_order) + 1, 0) FROM members_status
HAVING SUM(display_name = 'Damenflor') = 0 OR COUNT(*) = 0;
INSERT INTO members_status (id, display_name, sort_order)
SELECT '5a3e0000-0000-4000-8001-000000000004', 'Verkehrsgast', COALESCE(MAX(sort_order) + 1, 0) FROM members_status
HAVING SUM(display_name = 'Verkehrsgast') = 0 OR COUNT(*) = 0;
SET @ib = (SELECT id FROM members_status WHERE display_name = 'Inaktiver Bursch' ORDER BY sort_order LIMIT 1);
SET @ah = (SELECT id FROM members_status WHERE display_name = 'Alter Herr' ORDER BY sort_order LIMIT 1);
SET @damen = (SELECT id FROM members_status WHERE display_name = 'Damenflor' ORDER BY sort_order LIMIT 1);
SET @gast = (SELECT id FROM members_status WHERE display_name = 'Verkehrsgast' ORDER BY sort_order LIMIT 1);

INSERT IGNORE INTO members_member (id, first_name, last_name, user_ref, created_at) VALUES
    ('5a3e0000-0000-4000-8001-000000000100', 'Jonas', 'Klein', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000101', 'Paul', 'Hartmann', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000102', 'Leon', 'Schröder', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000103', 'Noah', 'Zimmermann', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000104', 'Anton', 'Lehmann', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000105', 'Elias', 'Krüger', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000106', 'Finn', 'Hofmann', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000107', 'Julian', 'Schmitt', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000108', 'Tom', 'Werner', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000109', 'Lukas', 'Hoffmann', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000110', 'Niklas', 'Meier', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000111', 'David', 'Fuchs', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000112', 'Heiner', 'Niehaus', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000113', 'Klaus', 'Becker', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000114', 'Werner', 'Schulz', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000115', 'Dieter', 'Krause', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000116', 'Thomas', 'Braun', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000117', 'Michael', 'Weiß', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000118', 'Stefan', 'Koch', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000119', 'Andreas', 'Richter', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000120', 'Peter', 'Neumann', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000121', 'Frank', 'Schwarz', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000122', 'Martin', 'Zimmer', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000123', 'Ulrich', 'Wolff', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000124', 'Sophie', 'Krämer', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000125', 'Marie', 'Lang', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000126', 'Anna', 'Vogt', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000127', 'Tim', 'Wolf', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000128', 'Ben', 'Scholz', NULL, @now),
    ('5a3e0000-0000-4000-8001-000000000129', 'Lena', 'Probe', NULL, @now);

INSERT IGNORE INTO members_member_status (id, member_id, status_id, since) VALUES
    ('5a3e0000-0000-4000-8001-000000000501', '5a3e0000-0000-4000-8001-000000000100', @fux, CURDATE() - INTERVAL 3 MONTH),
    ('5a3e0000-0000-4000-8001-000000000502', '5a3e0000-0000-4000-8001-000000000101', @fux, CURDATE() - INTERVAL 4 MONTH),
    ('5a3e0000-0000-4000-8001-000000000503', '5a3e0000-0000-4000-8001-000000000102', @fux, CURDATE() - INTERVAL 5 MONTH),
    ('5a3e0000-0000-4000-8001-000000000504', '5a3e0000-0000-4000-8001-000000000103', @fux, CURDATE() - INTERVAL 2 MONTH),
    ('5a3e0000-0000-4000-8001-000000000505', '5a3e0000-0000-4000-8001-000000000104', @fux, CURDATE() - INTERVAL 30 MONTH),
    ('5a3e0000-0000-4000-8001-000000000506', '5a3e0000-0000-4000-8001-000000000104', @bursch, CURDATE() - INTERVAL 18 MONTH),
    ('5a3e0000-0000-4000-8001-000000000507', '5a3e0000-0000-4000-8001-000000000105', @fux, CURDATE() - INTERVAL 28 MONTH),
    ('5a3e0000-0000-4000-8001-000000000508', '5a3e0000-0000-4000-8001-000000000105', @bursch, CURDATE() - INTERVAL 16 MONTH),
    ('5a3e0000-0000-4000-8001-000000000509', '5a3e0000-0000-4000-8001-000000000106', @fux, CURDATE() - INTERVAL 20 MONTH),
    ('5a3e0000-0000-4000-8001-000000000510', '5a3e0000-0000-4000-8001-000000000106', @bursch, CURDATE() - INTERVAL 8 MONTH),
    ('5a3e0000-0000-4000-8001-000000000511', '5a3e0000-0000-4000-8001-000000000107', @fux, CURDATE() - INTERVAL 40 MONTH),
    ('5a3e0000-0000-4000-8001-000000000512', '5a3e0000-0000-4000-8001-000000000107', @bursch, CURDATE() - INTERVAL 28 MONTH),
    ('5a3e0000-0000-4000-8001-000000000513', '5a3e0000-0000-4000-8001-000000000108', @fux, CURDATE() - INTERVAL 22 MONTH),
    ('5a3e0000-0000-4000-8001-000000000514', '5a3e0000-0000-4000-8001-000000000108', @bursch, CURDATE() - INTERVAL 10 MONTH),
    ('5a3e0000-0000-4000-8001-000000000515', '5a3e0000-0000-4000-8001-000000000109', @fux, CURDATE() - INTERVAL 60 MONTH),
    ('5a3e0000-0000-4000-8001-000000000516', '5a3e0000-0000-4000-8001-000000000109', @bursch, CURDATE() - INTERVAL 48 MONTH),
    ('5a3e0000-0000-4000-8001-000000000517', '5a3e0000-0000-4000-8001-000000000109', @ib, CURDATE() - INTERVAL 20 MONTH),
    ('5a3e0000-0000-4000-8001-000000000518', '5a3e0000-0000-4000-8001-000000000110', @fux, CURDATE() - INTERVAL 70 MONTH),
    ('5a3e0000-0000-4000-8001-000000000519', '5a3e0000-0000-4000-8001-000000000110', @bursch, CURDATE() - INTERVAL 58 MONTH),
    ('5a3e0000-0000-4000-8001-000000000520', '5a3e0000-0000-4000-8001-000000000110', @ib, CURDATE() - INTERVAL 30 MONTH),
    ('5a3e0000-0000-4000-8001-000000000521', '5a3e0000-0000-4000-8001-000000000111', @fux, CURDATE() - INTERVAL 55 MONTH),
    ('5a3e0000-0000-4000-8001-000000000522', '5a3e0000-0000-4000-8001-000000000111', @bursch, CURDATE() - INTERVAL 43 MONTH),
    ('5a3e0000-0000-4000-8001-000000000523', '5a3e0000-0000-4000-8001-000000000111', @ib, CURDATE() - INTERVAL 12 MONTH),
    ('5a3e0000-0000-4000-8001-000000000524', '5a3e0000-0000-4000-8001-000000000112', @fux, CURDATE() - INTERVAL 580 MONTH),
    ('5a3e0000-0000-4000-8001-000000000525', '5a3e0000-0000-4000-8001-000000000112', @bursch, CURDATE() - INTERVAL 568 MONTH),
    ('5a3e0000-0000-4000-8001-000000000526', '5a3e0000-0000-4000-8001-000000000112', @ah, CURDATE() - INTERVAL 520 MONTH),
    ('5a3e0000-0000-4000-8001-000000000527', '5a3e0000-0000-4000-8001-000000000113', @fux, CURDATE() - INTERVAL 500 MONTH),
    ('5a3e0000-0000-4000-8001-000000000528', '5a3e0000-0000-4000-8001-000000000113', @bursch, CURDATE() - INTERVAL 488 MONTH),
    ('5a3e0000-0000-4000-8001-000000000529', '5a3e0000-0000-4000-8001-000000000113', @ah, CURDATE() - INTERVAL 440 MONTH),
    ('5a3e0000-0000-4000-8001-000000000530', '5a3e0000-0000-4000-8001-000000000114', @fux, CURDATE() - INTERVAL 690 MONTH),
    ('5a3e0000-0000-4000-8001-000000000531', '5a3e0000-0000-4000-8001-000000000114', @bursch, CURDATE() - INTERVAL 678 MONTH),
    ('5a3e0000-0000-4000-8001-000000000532', '5a3e0000-0000-4000-8001-000000000114', @ah, CURDATE() - INTERVAL 630 MONTH),
    ('5a3e0000-0000-4000-8001-000000000533', '5a3e0000-0000-4000-8001-000000000115', @fux, CURDATE() - INTERVAL 400 MONTH),
    ('5a3e0000-0000-4000-8001-000000000534', '5a3e0000-0000-4000-8001-000000000115', @bursch, CURDATE() - INTERVAL 388 MONTH),
    ('5a3e0000-0000-4000-8001-000000000535', '5a3e0000-0000-4000-8001-000000000115', @ah, CURDATE() - INTERVAL 340 MONTH),
    ('5a3e0000-0000-4000-8001-000000000536', '5a3e0000-0000-4000-8001-000000000116', @fux, CURDATE() - INTERVAL 300 MONTH),
    ('5a3e0000-0000-4000-8001-000000000537', '5a3e0000-0000-4000-8001-000000000116', @bursch, CURDATE() - INTERVAL 288 MONTH),
    ('5a3e0000-0000-4000-8001-000000000538', '5a3e0000-0000-4000-8001-000000000116', @ah, CURDATE() - INTERVAL 240 MONTH),
    ('5a3e0000-0000-4000-8001-000000000539', '5a3e0000-0000-4000-8001-000000000117', @fux, CURDATE() - INTERVAL 260 MONTH),
    ('5a3e0000-0000-4000-8001-000000000540', '5a3e0000-0000-4000-8001-000000000117', @bursch, CURDATE() - INTERVAL 248 MONTH),
    ('5a3e0000-0000-4000-8001-000000000541', '5a3e0000-0000-4000-8001-000000000117', @ah, CURDATE() - INTERVAL 200 MONTH),
    ('5a3e0000-0000-4000-8001-000000000542', '5a3e0000-0000-4000-8001-000000000118', @fux, CURDATE() - INTERVAL 220 MONTH),
    ('5a3e0000-0000-4000-8001-000000000543', '5a3e0000-0000-4000-8001-000000000118', @bursch, CURDATE() - INTERVAL 208 MONTH),
    ('5a3e0000-0000-4000-8001-000000000544', '5a3e0000-0000-4000-8001-000000000118', @ah, CURDATE() - INTERVAL 160 MONTH),
    ('5a3e0000-0000-4000-8001-000000000545', '5a3e0000-0000-4000-8001-000000000119', @fux, CURDATE() - INTERVAL 180 MONTH),
    ('5a3e0000-0000-4000-8001-000000000546', '5a3e0000-0000-4000-8001-000000000119', @bursch, CURDATE() - INTERVAL 168 MONTH),
    ('5a3e0000-0000-4000-8001-000000000547', '5a3e0000-0000-4000-8001-000000000119', @ah, CURDATE() - INTERVAL 120 MONTH),
    ('5a3e0000-0000-4000-8001-000000000548', '5a3e0000-0000-4000-8001-000000000120', @fux, CURDATE() - INTERVAL 150 MONTH),
    ('5a3e0000-0000-4000-8001-000000000549', '5a3e0000-0000-4000-8001-000000000120', @bursch, CURDATE() - INTERVAL 138 MONTH),
    ('5a3e0000-0000-4000-8001-000000000550', '5a3e0000-0000-4000-8001-000000000120', @ah, CURDATE() - INTERVAL 90 MONTH),
    ('5a3e0000-0000-4000-8001-000000000551', '5a3e0000-0000-4000-8001-000000000121', @fux, CURDATE() - INTERVAL 120 MONTH),
    ('5a3e0000-0000-4000-8001-000000000552', '5a3e0000-0000-4000-8001-000000000121', @bursch, CURDATE() - INTERVAL 108 MONTH),
    ('5a3e0000-0000-4000-8001-000000000553', '5a3e0000-0000-4000-8001-000000000121', @ah, CURDATE() - INTERVAL 62 MONTH),
    ('5a3e0000-0000-4000-8001-000000000554', '5a3e0000-0000-4000-8001-000000000122', @fux, CURDATE() - INTERVAL 100 MONTH),
    ('5a3e0000-0000-4000-8001-000000000555', '5a3e0000-0000-4000-8001-000000000122', @bursch, CURDATE() - INTERVAL 88 MONTH),
    ('5a3e0000-0000-4000-8001-000000000556', '5a3e0000-0000-4000-8001-000000000122', @ah, CURDATE() - INTERVAL 40 MONTH),
    ('5a3e0000-0000-4000-8001-000000000557', '5a3e0000-0000-4000-8001-000000000123', @fux, CURDATE() - INTERVAL 760 MONTH),
    ('5a3e0000-0000-4000-8001-000000000558', '5a3e0000-0000-4000-8001-000000000123', @bursch, CURDATE() - INTERVAL 748 MONTH),
    ('5a3e0000-0000-4000-8001-000000000559', '5a3e0000-0000-4000-8001-000000000123', @ah, CURDATE() - INTERVAL 700 MONTH),
    ('5a3e0000-0000-4000-8001-000000000560', '5a3e0000-0000-4000-8001-000000000124', @damen, CURDATE() - INTERVAL 14 MONTH),
    ('5a3e0000-0000-4000-8001-000000000561', '5a3e0000-0000-4000-8001-000000000125', @damen, CURDATE() - INTERVAL 8 MONTH),
    ('5a3e0000-0000-4000-8001-000000000562', '5a3e0000-0000-4000-8001-000000000126', @damen, CURDATE() - INTERVAL 20 MONTH),
    ('5a3e0000-0000-4000-8001-000000000563', '5a3e0000-0000-4000-8001-000000000127', @gast, CURDATE() - INTERVAL 6 MONTH),
    ('5a3e0000-0000-4000-8001-000000000564', '5a3e0000-0000-4000-8001-000000000128', @gast, CURDATE() - INTERVAL 11 MONTH);

-- A Bursch who left and an Alter Herr who died.
UPDATE members_member SET left_at = '2023-10-01' WHERE id = '5a3e0000-0000-4000-8001-000000000108' AND left_at IS NULL;
UPDATE members_member SET died_at = '2024-03-12' WHERE id = '5a3e0000-0000-4000-8001-000000000114' AND died_at IS NULL;

-- Events around today, in Berlin time, stored in UTC (ADR 038). The
-- Verbindlichkeiten are those a new installation starts with.
SET @io = '0b11a700-0000-4000-8000-000000000001';
SET @o = '0b11a700-0000-4000-8000-000000000002';
SET @ho = '0b11a700-0000-4000-8000-000000000003';
SET @kneipe = CONVERT_TZ(TIMESTAMP(CURDATE() + INTERVAL 10 DAY, '20:15:00'), 'Europe/Berlin', 'UTC');
SET @stammtisch = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 14 DAY, '20:00:00'), 'Europe/Berlin', 'UTC');
SET @vortrag = CONVERT_TZ(TIMESTAMP(CURDATE() + INTERVAL 3 DAY, '19:30:00'), 'Europe/Berlin', 'UTC');
SET @convent = CONVERT_TZ(TIMESTAMP(CURDATE() + INTERVAL 5 DAY, '20:00:00'), 'Europe/Berlin', 'UTC');
SET @ausflug = CONVERT_TZ(TIMESTAMP(CURDATE() + INTERVAL 20 DAY, '10:00:00'), 'Europe/Berlin', 'UTC');

INSERT IGNORE INTO events_event (id, title, description, location_name, address, dress_code, starts_at, ends_at, all_day, is_public, obligation_id, slug,
    cancelled_at, sequence, created_at, updated_at) VALUES
    ('5a3e0000-0000-4000-8002-000000000001', 'Weihnachtskneipe', 'Mit Damen und Gästen.', 'Kneipsaal', '', 'Vollwichs', @kneipe, @kneipe + INTERVAL 4 HOUR, 0, 1, @ho,
        CONCAT(DATE(@kneipe), '-weihnachtskneipe'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000002', 'Stammtisch', '', 'Zum Löwen', 'Marktplatz 1, 12345 Musterstadt', '', @stammtisch, @stammtisch + INTERVAL 3 HOUR, 0, 0, @io,
        CONCAT(DATE(@stammtisch), '-stammtisch'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000011', 'Stammtisch', '', 'Zum Löwen', 'Marktplatz 1, 12345 Musterstadt', '', @stammtisch + INTERVAL 1 WEEK, @stammtisch + INTERVAL 1 WEEK + INTERVAL 3 HOUR, 0, 0, @io,
        CONCAT(DATE(@stammtisch + INTERVAL 1 WEEK), '-stammtisch'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000012', 'Stammtisch', '', 'Zum Löwen', 'Marktplatz 1, 12345 Musterstadt', '', @stammtisch + INTERVAL 3 WEEK, @stammtisch + INTERVAL 3 WEEK + INTERVAL 3 HOUR, 0, 0, @io,
        CONCAT(DATE(@stammtisch + INTERVAL 3 WEEK), '-stammtisch'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000003', 'Vortrag: Geschichte der Verbindung', 'Ein Alter Herr erzählt.', 'Bibliothek', '', '', @vortrag, @vortrag + INTERVAL 2 HOUR, 0, 1, @o,
        CONCAT(DATE(@vortrag), '-vortrag-geschichte-der-verbindung'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000004', 'Convent', '', 'Conventsraum', '', 'Couleur', @convent, @convent + INTERVAL 2 HOUR, 0, 0, @ho,
        CONCAT(DATE(@convent), '-convent'), @now, 1, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000005', 'Stiftungsfest', 'Drei Tage Fest.', '', '', '', CURDATE() + INTERVAL 30 DAY, CURDATE() + INTERVAL 32 DAY, 1, 1, @ho,
        CONCAT(CURDATE() + INTERVAL 30 DAY, '-stiftungsfest'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000006', 'Wanderung', 'Treffpunkt am Haus.', '', '', 'Wanderschuhe', @ausflug, @ausflug + INTERVAL 6 HOUR, 0, 0, @io,
        CONCAT(DATE(@ausflug), '-wanderung'), NULL, 0, @now, @now);

INSERT IGNORE INTO access_group_permission (group_ref, permission)
SELECT CONCAT('members.status:', id), 'events.internal.view' FROM members_status WHERE id IN (@fux, @bursch, @ib, @ah);
INSERT IGNORE INTO access_group_permission (group_ref, permission) VALUES (CONCAT('semesters.position:', @senior), 'events.manage');

-- Profiles: every member status may edit its own profile and Bierfamilie
-- and see the Bierfamilie of others; the Senior sees everyone's
-- emergency contacts.
INSERT IGNORE INTO access_group_permission (group_ref, permission)
SELECT CONCAT('members.status:', id), permission FROM members_status
JOIN (SELECT 'members.own.manage' AS permission UNION ALL SELECT 'bierfamilie.all.view' UNION ALL SELECT 'bierfamilie.own.manage') AS granted
WHERE id IN (@fux, @bursch, @ib, @ah);
INSERT IGNORE INTO access_group_permission (group_ref, permission) VALUES (CONCAT('semesters.position:', @senior), 'notfallkontakte.all.view');

-- Profile data of the members with accounts, set only where still empty.
UPDATE members_member SET nickname = 'Fritz', birth_date = '2005-06-02', birth_place = 'Bielefeld', email = 'felix.neumann@example.test', mobile = '+49 151 1000041',
    vita = 'Studiert **Lehramt** für Mathematik und Sport.\n\n### Im Bund\n- Fux seit diesem Semester\n- Spielt im Verbindungsorchester *Trompete*',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '1', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE',
    address2_label = 'Heimatanschrift', address2_street = 'Am Markt', address2_house_number = '7', address2_postcode = '33602', address2_city = 'Bielefeld', address2_region = 'Nordrhein-Westfalen', address2_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8000-000000000041' AND nickname IS NULL;
UPDATE members_member SET nickname = 'Bär', birth_date = '2002-11-23', birth_place = 'Osnabrück', email = 'bernd.bauer@example.test', mobile = '+49 151 1000042',
    vita = 'Studiert **Jura** in Münster.\n\n> Wer feiert, muss auch arbeiten.',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '1', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8000-000000000042' AND nickname IS NULL;
UPDATE members_member SET nickname = 'Seidl', birth_date = '2001-04-09', birth_place = 'Wien', email = 'simon.seidel@example.test', mobile = '+43 660 1000043',
    vita = 'Studiert **Maschinenbau**.\n\n1. Fuxenstunde gehalten\n2. Senior im laufenden Semester',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '1', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE',
    address2_label = 'Heimatanschrift', address2_street = 'Praterstraße', address2_house_number = '12', address2_postcode = '1020', address2_city = 'Wien', address2_country_code = 'AT'
WHERE id = '5a3e0000-0000-4000-8000-000000000043' AND nickname IS NULL;
UPDATE members_member SET nickname = 'Kiste', birth_date = '2003-03-14', birth_place = 'Münster', email = 'moritz.fischer@example.test', mobile = '+49 151 1000044',
    vita = 'Studiert **Maschinenbau** an der FH Münster.\n\n### In der Verbindung\n- Fuchsmajor im laufenden Semester',
    address1_label = 'Heimatanschrift', address1_supplement = 'c/o Familie Fischer', address1_street = 'Lindenweg', address1_house_number = '12', address1_postcode = '59269', address1_city = 'Beckum', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8000-000000000044' AND nickname IS NULL;

-- The Bierfamilie: Simon Seidel is the Leibbursch of Moritz Fischer and
-- Bernd Bauer, Moritz Fischer the Leibbursch of Felix Neumann.
INSERT IGNORE INTO bierfamilie_leibbursch (member_ref, leibbursch_ref, since) VALUES
    ('5a3e0000-0000-4000-8000-000000000044', '5a3e0000-0000-4000-8000-000000000043', CURDATE() - INTERVAL 37 MONTH),
    ('5a3e0000-0000-4000-8000-000000000042', '5a3e0000-0000-4000-8000-000000000043', CURDATE() - INTERVAL 25 MONTH),
    ('5a3e0000-0000-4000-8000-000000000041', '5a3e0000-0000-4000-8000-000000000044', CURDATE() - INTERVAL 1 MONTH);

-- Emergency contacts of the members with accounts.
INSERT IGNORE INTO notfallkontakte_contact (id, member_ref, sort_order, name, phone, email, comment) VALUES
    ('5a3e0000-0000-4000-8003-000000000001', '5a3e0000-0000-4000-8000-000000000041', 0, 'Sabine Neumann', '+49 170 2000041', 'sabine.neumann@example.test', 'Mutter'),
    ('5a3e0000-0000-4000-8003-000000000002', '5a3e0000-0000-4000-8000-000000000044', 0, 'Anna Fischer', '+49 170 2000044', NULL, 'Mutter, abends am besten erreichbar'),
    ('5a3e0000-0000-4000-8003-000000000003', '5a3e0000-0000-4000-8000-000000000044', 1, 'Paul Fischer', '+49 171 2000044', NULL, 'Bruder');

-- Profile data of the members without accounts, set only where still
-- empty. A few birthdays fall in the coming days. Lena Probe stays empty,
-- as a member nobody has filled in yet.
UPDATE members_member SET nickname = 'Jonny', birth_date = CURDATE() + INTERVAL 2 DAY - INTERVAL 20 YEAR, birth_place = 'Hamm', email = 'jonas.klein@example.test', mobile = '+49 151 3000100',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '1', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000100' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2007-02-11', birth_place = 'Soest', email = 'paul.hartmann@example.test', mobile = '+49 151 3000101',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '2', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000101' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Schrödi', birth_date = '2006-07-30', birth_place = 'Lingen', email = 'leon.schroeder@example.test', mobile = '+49 151 3000102',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '3', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000102' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = CURDATE() + INTERVAL 9 DAY - INTERVAL 19 YEAR, birth_place = 'Gütersloh', email = 'noah.zimmermann@example.test', mobile = '+49 151 3000103',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '4', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000103' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Toni', birth_date = '2004-05-17', birth_place = 'Rheine', email = 'anton.lehmann@example.test', mobile = '+49 151 3000104',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '1', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000104' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Krü', birth_date = '2003-12-29', birth_place = 'Coesfeld', email = 'elias.krueger@example.test', mobile = '+49 151 3000105',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '2', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000105' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2004-09-03', birth_place = 'Ahlen', email = 'finn.hofmann@example.test', mobile = '+49 151 3000106',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '3', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000106' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Schmidtchen', birth_date = '2002-01-21', birth_place = 'Dülmen', email = 'julian.schmitt@example.test', mobile = '+49 151 3000107',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '4', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000107' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2001-08-08', birth_place = 'Emsdetten', email = 'tom.werner@example.test', mobile = '+49 151 3000108',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '1', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000108' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Hoffi', birth_date = '1999-10-02', birth_place = 'Warendorf', email = 'lukas.hoffmann@example.test', mobile = '+49 151 3000109',
    address1_label = 'Heimatanschrift', address1_street = 'Hauptstraße', address1_house_number = '21', address1_postcode = '48231', address1_city = 'Warendorf', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000109' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1997-04-26', birth_place = 'Telgte', email = 'niklas.meier@example.test', mobile = '+49 151 3000110',
    address1_label = 'Heimatanschrift', address1_street = 'Lindenweg', address1_house_number = '23', address1_postcode = '48291', address1_city = 'Telgte', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000110' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Fuchsi', birth_date = CURDATE() + INTERVAL 5 DAY - INTERVAL 26 YEAR, birth_place = 'Greven', email = 'david.fuchs@example.test', mobile = '+49 151 3000111',
    address1_label = 'Heimatanschrift', address1_street = 'Kirchstraße', address1_house_number = '25', address1_postcode = '48268', address1_city = 'Greven', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000111' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Heini', birth_date = CURDATE() + INTERVAL 0 DAY - INTERVAL 72 YEAR, birth_place = 'Osnabrück', email = 'heiner.niehaus@example.test', mobile = '+49 151 3000112', phone = '+49 251 40112',
    address1_label = 'Heimatanschrift', address1_street = 'Bahnhofstraße', address1_house_number = '27', address1_postcode = '49074', address1_city = 'Osnabrück', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000112' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1961-06-14', birth_place = 'Paderborn', email = 'klaus.becker@example.test', mobile = '+49 151 3000113', phone = '+49 251 40113',
    address1_label = 'Heimatanschrift', address1_street = 'Gartenstraße', address1_house_number = '29', address1_postcode = '33098', address1_city = 'Paderborn', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000113' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1944-02-28', birth_place = 'Bremen', email = 'werner.schulz@example.test', mobile = '+49 151 3000114', phone = '+49 251 40114',
    address1_label = 'Heimatanschrift', address1_street = 'Schillerstraße', address1_house_number = '31', address1_postcode = '28195', address1_city = 'Bremen', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000114' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Didi', birth_date = '1968-11-05', birth_place = 'Hamm', email = 'dieter.krause@example.test', mobile = '+49 151 3000115', phone = '+49 251 40115',
    address1_label = 'Heimatanschrift', address1_street = 'Goethestraße', address1_house_number = '33', address1_postcode = '59065', address1_city = 'Hamm', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000115' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1977-03-19', birth_place = 'Köln', email = 'thomas.braun@example.test', mobile = '+49 151 3000116', phone = '+49 251 40116',
    address1_label = 'Heimatanschrift', address1_street = 'Am Wall', address1_house_number = '35', address1_postcode = '50667', address1_city = 'Köln', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000116' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Michi', birth_date = CURDATE() + INTERVAL 14 DAY - INTERVAL 46 YEAR, birth_place = 'Bonn', email = 'michael.weiss@example.test', mobile = '+49 151 3000117', phone = '+49 251 40117',
    address1_label = 'Heimatanschrift', address1_street = 'Mühlenweg', address1_house_number = '37', address1_postcode = '53111', address1_city = 'Bonn', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000117' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1983-08-24', birth_place = 'Kassel', email = 'stefan.koch@example.test', mobile = '+49 151 3000118', phone = '+49 251 40118',
    address1_label = 'Heimatanschrift', address1_street = 'Ringstraße', address1_house_number = '39', address1_postcode = '34117', address1_city = 'Kassel', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000118' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1987-05-09', birth_place = 'Essen', email = 'andreas.richter@example.test', mobile = '+49 151 3000119', phone = '+49 251 40119',
    address1_label = 'Heimatanschrift', address1_street = 'Hauptstraße', address1_house_number = '41', address1_postcode = '45127', address1_city = 'Essen', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000119' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Pit', birth_date = '1990-01-30', birth_place = 'Dortmund', email = 'peter.neumann@example.test', mobile = '+49 151 3000120', phone = '+49 251 40120',
    address1_label = 'Heimatanschrift', address1_street = 'Lindenweg', address1_house_number = '43', address1_postcode = '44135', address1_city = 'Dortmund', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000120' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1993-09-12', birth_place = 'Hagen', email = 'frank.schwarz@example.test', mobile = '+49 151 3000121', phone = '+49 251 40121',
    address1_label = 'Heimatanschrift', address1_street = 'Kirchstraße', address1_house_number = '45', address1_postcode = '58095', address1_city = 'Hagen', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000121' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1995-12-07', birth_place = 'Unna', email = 'martin.zimmer@example.test', mobile = '+49 151 3000122', phone = '+49 251 40122',
    address1_label = 'Heimatanschrift', address1_street = 'Bahnhofstraße', address1_house_number = '47', address1_postcode = '59423', address1_city = 'Unna', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000122' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Ulle', birth_date = '1940-04-04', birth_place = 'Detmold', email = 'ulrich.wolff@example.test', mobile = '+49 151 3000123', phone = '+49 251 40123',
    address1_label = 'Heimatanschrift', address1_street = 'Gartenstraße', address1_house_number = '49', address1_postcode = '32756', address1_city = 'Detmold', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000123' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2003-06-21', birth_place = 'Münster', email = 'sophie.kraemer@example.test', mobile = '+49 151 3000124',
    address1_label = 'Heimatanschrift', address1_street = 'Schillerstraße', address1_house_number = '51', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000124' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2004-10-15', birth_place = 'Münster', email = 'marie.lang@example.test', mobile = '+49 151 3000125',
    address1_label = 'Heimatanschrift', address1_street = 'Goethestraße', address1_house_number = '53', address1_postcode = '48143', address1_city = 'Münster', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000125' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2002-03-02', birth_place = 'Hiltrup', email = 'anna.vogt@example.test', mobile = '+49 151 3000126',
    address1_label = 'Heimatanschrift', address1_street = 'Am Wall', address1_house_number = '55', address1_postcode = '48165', address1_city = 'Hiltrup', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000126' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2005-07-07', birth_place = 'Enschede', email = 'tim.wolf@example.test', mobile = '+49 151 3000127',
    address1_label = 'Heimatanschrift', address1_street = 'Mühlenweg', address1_house_number = '57', address1_postcode = '7511', address1_city = 'Enschede', address1_country_code = 'NL'
WHERE id = '5a3e0000-0000-4000-8001-000000000127' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2004-11-11', birth_place = 'Gronau', email = 'ben.scholz@example.test', mobile = '+49 151 3000128',
    address1_label = 'Heimatanschrift', address1_street = 'Ringstraße', address1_house_number = '59', address1_postcode = '48599', address1_city = 'Gronau', address1_country_code = 'DE'
WHERE id = '5a3e0000-0000-4000-8001-000000000128' AND birth_date IS NULL;

-- KV numbers of the Burschen and Alten Herren.
INSERT IGNORE INTO kartellverband_member (member_ref, kv_number) VALUES
    ('5a3e0000-0000-4000-8000-000000000042', '48211'),
    ('5a3e0000-0000-4000-8000-000000000043', '47902'),
    ('5a3e0000-0000-4000-8000-000000000044', '47903'),
    ('5a3e0000-0000-4000-8001-000000000104', '48530'),
    ('5a3e0000-0000-4000-8001-000000000107', '47120'),
    ('5a3e0000-0000-4000-8001-000000000109', '45018'),
    ('5a3e0000-0000-4000-8001-000000000112', '10733'),
    ('5a3e0000-0000-4000-8001-000000000113', '15210'),
    ('5a3e0000-0000-4000-8001-000000000115', '22861'),
    ('5a3e0000-0000-4000-8001-000000000116', '29044'),
    ('5a3e0000-0000-4000-8001-000000000120', '38377');

-- More offices, looked up by name like Senior and Fuchsmajor.
INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge)
SELECT '5a3e0000-0000-4000-8000-000000000013', 'Consenior', COALESCE(MAX(sort_order) + 1, 0), 'vx', 1 FROM semesters_position
HAVING SUM(display_name = 'Consenior') = 0 OR COUNT(*) = 0;
INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge)
SELECT '5a3e0000-0000-4000-8000-000000000014', 'Scriptor', COALESCE(MAX(sort_order) + 1, 0), 'xx', 1 FROM semesters_position
HAVING SUM(display_name = 'Scriptor') = 0 OR COUNT(*) = 0;
INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge)
SELECT '5a3e0000-0000-4000-8000-000000000015', 'Altherrensenior', COALESCE(MAX(sort_order) + 1, 0), 'AH-x', 1 FROM semesters_position
HAVING SUM(display_name = 'Altherrensenior') = 0 OR COUNT(*) = 0;
INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge)
SELECT '5a3e0000-0000-4000-8000-000000000016', 'Hauswart', COALESCE(MAX(sort_order) + 1, 0), NULL, 0 FROM semesters_position
HAVING SUM(display_name = 'Hauswart') = 0 OR COUNT(*) = 0;
SET @consenior = (SELECT id FROM semesters_position WHERE display_name = 'Consenior' ORDER BY sort_order LIMIT 1);
SET @scriptor = (SELECT id FROM semesters_position WHERE display_name = 'Scriptor' ORDER BY sort_order LIMIT 1);
SET @ahx = (SELECT id FROM semesters_position WHERE display_name = 'Altherrensenior' ORDER BY sort_order LIMIT 1);
SET @hauswart = (SELECT id FROM semesters_position WHERE display_name = 'Hauswart' ORDER BY sort_order LIMIT 1);

-- The semester before the current one, unless one already precedes it.
INSERT INTO semesters_semester (id, display_name, starts_on)
SELECT '5a3e0000-0000-4000-8000-000000000022', 'Vorsemester', s.starts_on - INTERVAL 6 MONTH
FROM semesters_semester s WHERE s.id = @semester
AND NOT EXISTS (SELECT 1 FROM semesters_semester o WHERE o.starts_on < s.starts_on);
SET @previous = (SELECT o.id FROM semesters_semester o JOIN semesters_semester s ON s.id = @semester
    WHERE o.starts_on < s.starts_on ORDER BY o.starts_on DESC LIMIT 1);

-- Offices of this and the previous semester, so the Werdegang shows a
-- history: Simon Seidel was Fuchsmajor before he became Senior.
INSERT IGNORE INTO semesters_assignment (semester_id, position_id, member_ref) VALUES
    (@semester, @consenior, '5a3e0000-0000-4000-8001-000000000104'),
    (@semester, @scriptor, '5a3e0000-0000-4000-8000-000000000042'),
    (@semester, @ahx, '5a3e0000-0000-4000-8001-000000000116'),
    (@semester, @hauswart, '5a3e0000-0000-4000-8001-000000000105'),
    (@previous, @senior, '5a3e0000-0000-4000-8001-000000000107'),
    (@previous, @consenior, '5a3e0000-0000-4000-8000-000000000043'),
    (@previous, @fuchsmajor, '5a3e0000-0000-4000-8000-000000000044'),
    (@previous, @scriptor, '5a3e0000-0000-4000-8001-000000000106'),
    (@previous, @ahx, '5a3e0000-0000-4000-8001-000000000116');

-- More of the Bierfamilie: an Altherren line over three generations and
-- the Leibfüchse of the younger Burschen.
INSERT IGNORE INTO bierfamilie_leibbursch (member_ref, leibbursch_ref, since) VALUES
    ('5a3e0000-0000-4000-8001-000000000113', '5a3e0000-0000-4000-8001-000000000112', CURDATE() - INTERVAL 499 MONTH),
    ('5a3e0000-0000-4000-8001-000000000115', '5a3e0000-0000-4000-8001-000000000113', CURDATE() - INTERVAL 399 MONTH),
    ('5a3e0000-0000-4000-8001-000000000116', '5a3e0000-0000-4000-8001-000000000115', CURDATE() - INTERVAL 299 MONTH),
    ('5a3e0000-0000-4000-8001-000000000104', '5a3e0000-0000-4000-8001-000000000107', CURDATE() - INTERVAL 29 MONTH),
    ('5a3e0000-0000-4000-8001-000000000105', '5a3e0000-0000-4000-8001-000000000107', CURDATE() - INTERVAL 27 MONTH),
    ('5a3e0000-0000-4000-8001-000000000100', '5a3e0000-0000-4000-8001-000000000104', CURDATE() - INTERVAL 2 MONTH),
    ('5a3e0000-0000-4000-8001-000000000101', '5a3e0000-0000-4000-8001-000000000105', CURDATE() - INTERVAL 3 MONTH);

-- More emergency contacts, one without phone number.
INSERT IGNORE INTO notfallkontakte_contact (id, member_ref, sort_order, name, phone, email, comment) VALUES
    ('5a3e0000-0000-4000-8003-000000000004', '5a3e0000-0000-4000-8000-000000000042', 0, 'Gerda Bauer', '+49 170 2000042', NULL, 'Großmutter'),
    ('5a3e0000-0000-4000-8003-000000000005', '5a3e0000-0000-4000-8000-000000000043', 0, 'Lisa Seidel', '+43 664 2000043', 'lisa.seidel@example.test', 'Schwester, Wien'),
    ('5a3e0000-0000-4000-8003-000000000006', '5a3e0000-0000-4000-8001-000000000100', 0, 'Petra Klein', '+49 170 2000100', NULL, NULL),
    ('5a3e0000-0000-4000-8003-000000000007', '5a3e0000-0000-4000-8001-000000000112', 0, 'Hildegard Niehaus', NULL, 'h.niehaus@example.test', 'Ehefrau, telefonisch schwer erreichbar');

-- Registration requests (PRD 006): three open, one accepted, one archived.
INSERT IGNORE INTO registration_request (id, email, first_name, last_name, birthday, created_at, accepted_at, archived_at) VALUES
    ('5a3e0000-0000-4000-8004-000000000001', 'jakob.berg@example.test', 'Jakob', 'Berg', '2007-03-18', @now - INTERVAL 2 DAY, NULL, NULL),
    ('5a3e0000-0000-4000-8004-000000000002', 'henrik.vogel@example.test', 'Henrik', 'Vogel', '2006-09-02', @now - INTERVAL 5 HOUR, NULL, NULL),
    ('5a3e0000-0000-4000-8004-000000000003', 'karl.heinz.winter@example.test', 'Karl-Heinz', 'Winter', '1958-12-01', @now - INTERVAL 9 DAY, NULL, NULL),
    ('5a3e0000-0000-4000-8004-000000000004', 'jonas.klein@example.test', 'Jonas', 'Klein', '2006-01-01', @now - INTERVAL 4 MONTH, @now - INTERVAL 3 MONTH, NULL),
    ('5a3e0000-0000-4000-8004-000000000005', 'spam@example.test', 'Max', 'Mustermann', '2000-01-01', @now - INTERVAL 1 MONTH, NULL, @now - INTERVAL 1 MONTH);

-- More events: a monthly Altherren-Stammtisch, a Fuxenstunde every other
-- week, a Lernraum on the first days of the exam weeks, and a public
-- event of last month that is already past. Each date is its own event.
SET @ahstammtisch = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 2 MONTH, '19:00:00'), 'Europe/Berlin', 'UTC');
SET @fuxenstunde = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 4 WEEK, '18:00:00'), 'Europe/Berlin', 'UTC');
SET @lernraum = CONVERT_TZ(TIMESTAMP(CURDATE() + INTERVAL 40 DAY, '09:00:00'), 'Europe/Berlin', 'UTC');
SET @tag = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 25 DAY, '11:00:00'), 'Europe/Berlin', 'UTC');
INSERT IGNORE INTO events_event (id, title, description, location_name, address, dress_code, starts_at, ends_at, all_day, is_public, obligation_id, slug,
    cancelled_at, sequence, created_at, updated_at) VALUES
    ('5a3e0000-0000-4000-8002-000000000007', 'Altherren-Stammtisch', 'Auch für Gäste aus anderen Verbindungen.', 'Ratskeller', 'Prinzipalmarkt 8, 48143 Münster', '', @ahstammtisch, @ahstammtisch + INTERVAL 3 HOUR, 0, 0, @o,
        CONCAT(DATE(@ahstammtisch), '-altherren-stammtisch'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000013', 'Altherren-Stammtisch', 'Auch für Gäste aus anderen Verbindungen.', 'Ratskeller', 'Prinzipalmarkt 8, 48143 Münster', '', @ahstammtisch + INTERVAL 1 MONTH, @ahstammtisch + INTERVAL 1 MONTH + INTERVAL 3 HOUR, 0, 0, @o,
        CONCAT(DATE(@ahstammtisch + INTERVAL 1 MONTH), '-altherren-stammtisch'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000014', 'Altherren-Stammtisch', 'Auch für Gäste aus anderen Verbindungen.', 'Ratskeller', 'Prinzipalmarkt 8, 48143 Münster', '', @ahstammtisch + INTERVAL 3 MONTH, @ahstammtisch + INTERVAL 3 MONTH + INTERVAL 3 HOUR, 0, 0, @o,
        CONCAT(DATE(@ahstammtisch + INTERVAL 3 MONTH), '-altherren-stammtisch'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000008', 'Fuxenstunde', 'Mit dem Fuchsmajor. Bitte Liederbuch mitbringen.', 'Fuxenzimmer', '', 'Couleur', @fuxenstunde, @fuxenstunde + INTERVAL 90 MINUTE, 0, 0, @ho,
        CONCAT(DATE(@fuxenstunde), '-fuxenstunde'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000015', 'Fuxenstunde', 'Mit dem Fuchsmajor. Bitte Liederbuch mitbringen.', 'Fuxenzimmer', '', 'Couleur', @fuxenstunde + INTERVAL 2 WEEK, @fuxenstunde + INTERVAL 2 WEEK + INTERVAL 90 MINUTE, 0, 0, @ho,
        CONCAT(DATE(@fuxenstunde + INTERVAL 2 WEEK), '-fuxenstunde'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000016', 'Fuxenstunde', 'Mit dem Fuchsmajor. Bitte Liederbuch mitbringen.', 'Fuxenzimmer', '', 'Couleur', @fuxenstunde + INTERVAL 6 WEEK, @fuxenstunde + INTERVAL 6 WEEK + INTERVAL 90 MINUTE, 0, 0, @ho,
        CONCAT(DATE(@fuxenstunde + INTERVAL 6 WEEK), '-fuxenstunde'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000009', 'Lernraum in der Klausurenphase', 'Das Haus ist ruhig, Kaffee steht bereit.', 'Bibliothek', '', '', @lernraum, @lernraum + INTERVAL 8 HOUR, 0, 0, @io,
        CONCAT(DATE(@lernraum), '-lernraum-in-der-klausurenphase'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000017', 'Lernraum in der Klausurenphase', 'Das Haus ist ruhig, Kaffee steht bereit.', 'Bibliothek', '', '', @lernraum + INTERVAL 1 DAY, @lernraum + INTERVAL 1 DAY + INTERVAL 8 HOUR, 0, 0, @io,
        CONCAT(DATE(@lernraum + INTERVAL 1 DAY), '-lernraum-in-der-klausurenphase'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000018', 'Lernraum in der Klausurenphase', 'Das Haus ist ruhig, Kaffee steht bereit.', 'Bibliothek', '', '', @lernraum + INTERVAL 2 DAY, @lernraum + INTERVAL 2 DAY + INTERVAL 8 HOUR, 0, 0, @io,
        CONCAT(DATE(@lernraum + INTERVAL 2 DAY), '-lernraum-in-der-klausurenphase'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000010', 'Tag der offenen Tür', 'Für Schülerinnen, Schüler und Erstsemester.', 'Verbindungshaus', '', '', @tag, @tag + INTERVAL 5 HOUR, 0, 1, @io,
        CONCAT(DATE(@tag), '-tag-der-offenen-tuer'), NULL, 0, @now, @now);


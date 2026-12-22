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
-- Stammtisch with a skipped date, a cancelled one, and one at 20:15 c.t.
-- Fuxen, Burschen, Inaktive Burschen, and Alte Herren may see internal
-- events; the Senior may manage them. Everyone sees the public ones.
--
-- The statuses Fux and Bursch, the positions Senior and Fuchsmajor, and a
-- semester that includes today are reused by name or date if they exist.
-- Running it again changes nothing.

SET @now = UTC_TIMESTAMP();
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
    cancelled_at, repeat_frequency, repeat_interval, repeat_until, sequence, created_at, updated_at) VALUES
    ('5a3e0000-0000-4000-8002-000000000001', 'Weihnachtskneipe', 'Mit Damen und Gästen.', 'Kneipsaal', '', 'Vollwichs', @kneipe, @kneipe + INTERVAL 4 HOUR, 0, 1, @ho,
        CONCAT(DATE(@kneipe), '-weihnachtskneipe'), NULL, NULL, NULL, NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000002', 'Stammtisch', '', 'Zum Löwen', 'Marktplatz 1, 12345 Musterstadt', '', @stammtisch, @stammtisch + INTERVAL 3 HOUR, 0, 0, @io,
        CONCAT(DATE(@stammtisch), '-stammtisch'), NULL, 'weekly', 1, CURDATE() + INTERVAL 8 WEEK, 1, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000003', 'Vortrag: Geschichte der Verbindung', 'Ein Alter Herr erzählt.', 'Bibliothek', '', '', @vortrag, @vortrag + INTERVAL 2 HOUR, 0, 1, @o,
        CONCAT(DATE(@vortrag), '-vortrag-geschichte-der-verbindung'), NULL, NULL, NULL, NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000004', 'Convent', '', 'Conventsraum', '', 'Couleur', @convent, @convent + INTERVAL 2 HOUR, 0, 0, @ho,
        CONCAT(DATE(@convent), '-convent'), @now, NULL, NULL, NULL, 1, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000005', 'Stiftungsfest', 'Drei Tage Fest.', '', '', '', CURDATE() + INTERVAL 30 DAY, CURDATE() + INTERVAL 32 DAY, 1, 1, @ho,
        CONCAT(CURDATE() + INTERVAL 30 DAY, '-stiftungsfest'), NULL, NULL, NULL, NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000006', 'Wanderung', 'Treffpunkt am Haus.', '', '', 'Wanderschuhe', @ausflug, @ausflug + INTERVAL 6 HOUR, 0, 0, @io,
        CONCAT(DATE(@ausflug), '-wanderung'), NULL, NULL, NULL, NULL, 0, @now, @now);

-- The Stammtisch skips the coming week.
INSERT IGNORE INTO events_skip (event_id, skipped_on) VALUES
    ('5a3e0000-0000-4000-8002-000000000002', CURDATE() + INTERVAL 7 DAY);

INSERT IGNORE INTO access_group_permission (group_ref, permission)
SELECT CONCAT('members.status:', id), 'events.internal.view' FROM members_status WHERE id IN (@fux, @bursch, @ib, @ah);
INSERT IGNORE INTO access_group_permission (group_ref, permission) VALUES (CONCAT('semesters.position:', @senior), 'events.manage');

-- Profiles: every member status may edit its own profile and Bierfamilie
-- and see the Bierfamilie of others; the Senior sees everyone's
-- emergency contacts.
INSERT IGNORE INTO access_group_permission (group_ref, permission)
SELECT CONCAT('members.status:', id), permission FROM members_status
JOIN (SELECT 'members.own.manage' AS permission UNION ALL SELECT 'bierfamilie.view' UNION ALL SELECT 'bierfamilie.own.manage') AS granted
WHERE id IN (@fux, @bursch, @ib, @ah);
INSERT IGNORE INTO access_group_permission (group_ref, permission) VALUES (CONCAT('semesters.position:', @senior), 'notfallkontakte.view');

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

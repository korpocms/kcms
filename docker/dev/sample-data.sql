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
-- Four older semesters with offices and past events give the photo
-- library 128 photos across six semesters.
--
-- A few invented Korporationen (PRD 015) host Chargiertermine (PRD 016)
-- of the past and the coming weeks: with and without a host or a time,
-- one cancelled, with several, one, and no participants. Burschen,
-- Inaktive Burschen, and Alte Herren see them, the Senior manages them,
-- and the Fuxen do not see them. All four statuses see the register.
--
-- Profile pictures and photos are files, not rows:
-- docker/dev/load-sample-data.sh loads this file and copies them from
-- docker/dev/sample-photos/ and docker/dev/sample-event-photos/.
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
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '1', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland',
    address2_label = 'Heimatanschrift', address2_street = 'Am Markt', address2_house_number = '7', address2_postcode = '33602', address2_city = 'Bielefeld', address2_region = 'Nordrhein-Westfalen', address2_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8000-000000000041' AND nickname IS NULL;
UPDATE members_member SET nickname = 'Bär', birth_date = '2002-11-23', birth_place = 'Osnabrück', email = 'bernd.bauer@example.test', mobile = '+49 151 1000042',
    vita = 'Studiert **Jura** in Münster.\n\n> Wer feiert, muss auch arbeiten.',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '1', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8000-000000000042' AND nickname IS NULL;
UPDATE members_member SET nickname = 'Seidl', birth_date = '2001-04-09', birth_place = 'Wien', email = 'simon.seidel@example.test', mobile = '+43 660 1000043',
    vita = 'Studiert **Maschinenbau**.\n\n1. Fuxenstunde gehalten\n2. Senior im laufenden Semester',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '1', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland',
    address2_label = 'Heimatanschrift', address2_street = 'Praterstraße', address2_house_number = '12', address2_postcode = '1020', address2_city = 'Wien', address2_country = 'Österreich'
WHERE id = '5a3e0000-0000-4000-8000-000000000043' AND nickname IS NULL;
UPDATE members_member SET nickname = 'Kiste', birth_date = '2003-03-14', birth_place = 'Münster', email = 'moritz.fischer@example.test', mobile = '+49 151 1000044',
    vita = 'Studiert **Maschinenbau** an der FH Münster.\n\n### In der Verbindung\n- Fuchsmajor im laufenden Semester',
    address1_label = 'Heimatanschrift', address1_supplement = 'c/o Familie Fischer', address1_street = 'Lindenweg', address1_house_number = '12', address1_postcode = '59269', address1_city = 'Beckum', address1_country = 'Deutschland'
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
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '1', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000100' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2007-02-11', birth_place = 'Soest', email = 'paul.hartmann@example.test', mobile = '+49 151 3000101',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '2', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000101' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Schrödi', birth_date = '2006-07-30', birth_place = 'Lingen', email = 'leon.schroeder@example.test', mobile = '+49 151 3000102',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '3', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000102' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = CURDATE() + INTERVAL 9 DAY - INTERVAL 19 YEAR, birth_place = 'Gütersloh', email = 'noah.zimmermann@example.test', mobile = '+49 151 3000103',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '4', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000103' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Toni', birth_date = '2004-05-17', birth_place = 'Rheine', email = 'anton.lehmann@example.test', mobile = '+49 151 3000104',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '1', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000104' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Krü', birth_date = '2003-12-29', birth_place = 'Coesfeld', email = 'elias.krueger@example.test', mobile = '+49 151 3000105',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '2', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000105' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2004-09-03', birth_place = 'Ahlen', email = 'finn.hofmann@example.test', mobile = '+49 151 3000106',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '3', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000106' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Schmidtchen', birth_date = '2002-01-21', birth_place = 'Dülmen', email = 'julian.schmitt@example.test', mobile = '+49 151 3000107',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '4', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000107' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2001-08-08', birth_place = 'Emsdetten', email = 'tom.werner@example.test', mobile = '+49 151 3000108',
    address1_label = 'Semesteranschrift', address1_street = 'Musterstraße', address1_house_number = '1', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000108' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Hoffi', birth_date = '1999-10-02', birth_place = 'Warendorf', email = 'lukas.hoffmann@example.test', mobile = '+49 151 3000109',
    address1_label = 'Heimatanschrift', address1_street = 'Hauptstraße', address1_house_number = '21', address1_postcode = '48231', address1_city = 'Warendorf', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000109' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1997-04-26', birth_place = 'Telgte', email = 'niklas.meier@example.test', mobile = '+49 151 3000110',
    address1_label = 'Heimatanschrift', address1_street = 'Lindenweg', address1_house_number = '23', address1_postcode = '48291', address1_city = 'Telgte', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000110' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Fuchsi', birth_date = CURDATE() + INTERVAL 5 DAY - INTERVAL 26 YEAR, birth_place = 'Greven', email = 'david.fuchs@example.test', mobile = '+49 151 3000111',
    address1_label = 'Heimatanschrift', address1_street = 'Kirchstraße', address1_house_number = '25', address1_postcode = '48268', address1_city = 'Greven', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000111' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Heini', birth_date = CURDATE() + INTERVAL 0 DAY - INTERVAL 72 YEAR, birth_place = 'Osnabrück', email = 'heiner.niehaus@example.test', mobile = '+49 151 3000112', phone = '+49 251 40112',
    address1_label = 'Heimatanschrift', address1_street = 'Bahnhofstraße', address1_house_number = '27', address1_postcode = '49074', address1_city = 'Osnabrück', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000112' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1961-06-14', birth_place = 'Paderborn', email = 'klaus.becker@example.test', mobile = '+49 151 3000113', phone = '+49 251 40113',
    address1_label = 'Heimatanschrift', address1_street = 'Gartenstraße', address1_house_number = '29', address1_postcode = '33098', address1_city = 'Paderborn', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000113' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1944-02-28', birth_place = 'Bremen', email = 'werner.schulz@example.test', mobile = '+49 151 3000114', phone = '+49 251 40114',
    address1_label = 'Heimatanschrift', address1_street = 'Schillerstraße', address1_house_number = '31', address1_postcode = '28195', address1_city = 'Bremen', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000114' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Didi', birth_date = '1968-11-05', birth_place = 'Hamm', email = 'dieter.krause@example.test', mobile = '+49 151 3000115', phone = '+49 251 40115',
    address1_label = 'Heimatanschrift', address1_street = 'Goethestraße', address1_house_number = '33', address1_postcode = '59065', address1_city = 'Hamm', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000115' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1977-03-19', birth_place = 'Köln', email = 'thomas.braun@example.test', mobile = '+49 151 3000116', phone = '+49 251 40116',
    address1_label = 'Heimatanschrift', address1_street = 'Am Wall', address1_house_number = '35', address1_postcode = '50667', address1_city = 'Köln', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000116' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Michi', birth_date = CURDATE() + INTERVAL 14 DAY - INTERVAL 46 YEAR, birth_place = 'Bonn', email = 'michael.weiss@example.test', mobile = '+49 151 3000117', phone = '+49 251 40117',
    address1_label = 'Heimatanschrift', address1_street = 'Mühlenweg', address1_house_number = '37', address1_postcode = '53111', address1_city = 'Bonn', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000117' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1983-08-24', birth_place = 'Kassel', email = 'stefan.koch@example.test', mobile = '+49 151 3000118', phone = '+49 251 40118',
    address1_label = 'Heimatanschrift', address1_street = 'Ringstraße', address1_house_number = '39', address1_postcode = '34117', address1_city = 'Kassel', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000118' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1987-05-09', birth_place = 'Essen', email = 'andreas.richter@example.test', mobile = '+49 151 3000119', phone = '+49 251 40119',
    address1_label = 'Heimatanschrift', address1_street = 'Hauptstraße', address1_house_number = '41', address1_postcode = '45127', address1_city = 'Essen', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000119' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Pit', birth_date = '1990-01-30', birth_place = 'Dortmund', email = 'peter.neumann@example.test', mobile = '+49 151 3000120', phone = '+49 251 40120',
    address1_label = 'Heimatanschrift', address1_street = 'Lindenweg', address1_house_number = '43', address1_postcode = '44135', address1_city = 'Dortmund', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000120' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1993-09-12', birth_place = 'Hagen', email = 'frank.schwarz@example.test', mobile = '+49 151 3000121', phone = '+49 251 40121',
    address1_label = 'Heimatanschrift', address1_street = 'Kirchstraße', address1_house_number = '45', address1_postcode = '58095', address1_city = 'Hagen', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000121' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '1995-12-07', birth_place = 'Unna', email = 'martin.zimmer@example.test', mobile = '+49 151 3000122', phone = '+49 251 40122',
    address1_label = 'Heimatanschrift', address1_street = 'Bahnhofstraße', address1_house_number = '47', address1_postcode = '59423', address1_city = 'Unna', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000122' AND birth_date IS NULL;
UPDATE members_member SET nickname = 'Ulle', birth_date = '1940-04-04', birth_place = 'Detmold', email = 'ulrich.wolff@example.test', mobile = '+49 151 3000123', phone = '+49 251 40123',
    address1_label = 'Heimatanschrift', address1_street = 'Gartenstraße', address1_house_number = '49', address1_postcode = '32756', address1_city = 'Detmold', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000123' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2003-06-21', birth_place = 'Münster', email = 'sophie.kraemer@example.test', mobile = '+49 151 3000124',
    address1_label = 'Heimatanschrift', address1_street = 'Schillerstraße', address1_house_number = '51', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000124' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2004-10-15', birth_place = 'Münster', email = 'marie.lang@example.test', mobile = '+49 151 3000125',
    address1_label = 'Heimatanschrift', address1_street = 'Goethestraße', address1_house_number = '53', address1_postcode = '48143', address1_city = 'Münster', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000125' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2002-03-02', birth_place = 'Hiltrup', email = 'anna.vogt@example.test', mobile = '+49 151 3000126',
    address1_label = 'Heimatanschrift', address1_street = 'Am Wall', address1_house_number = '55', address1_postcode = '48165', address1_city = 'Hiltrup', address1_country = 'Deutschland'
WHERE id = '5a3e0000-0000-4000-8001-000000000126' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2005-07-07', birth_place = 'Enschede', email = 'tim.wolf@example.test', mobile = '+49 151 3000127',
    address1_label = 'Heimatanschrift', address1_street = 'Mühlenweg', address1_house_number = '57', address1_postcode = '7511', address1_city = 'Enschede', address1_country = 'Niederlande'
WHERE id = '5a3e0000-0000-4000-8001-000000000127' AND birth_date IS NULL;
UPDATE members_member SET nickname = NULL, birth_date = '2004-11-11', birth_place = 'Gronau', email = 'ben.scholz@example.test', mobile = '+49 151 3000128',
    address1_label = 'Heimatanschrift', address1_street = 'Ringstraße', address1_house_number = '59', address1_postcode = '48599', address1_city = 'Gronau', address1_country = 'Deutschland'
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


-- Four semesters before the previous one, named after their start, with
-- their offices, so the photo library and the Werdegang reach two years
-- back.
SET @start = (SELECT starts_on FROM semesters_semester WHERE id = @previous);
INSERT IGNORE INTO semesters_semester (id, display_name, starts_on)
SELECT id, IF(MONTH(d) BETWEEN 3 AND 8, CONCAT('Sommersemester ', YEAR(d)),
        CONCAT('Wintersemester ', YEAR(d - INTERVAL 2 MONTH), '/', RIGHT(YEAR(d - INTERVAL 2 MONTH) + 1, 2))), d
FROM (SELECT '5a3e0000-0000-4000-8000-000000000023' AS id, @start - INTERVAL 6 MONTH AS d
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000024', @start - INTERVAL 12 MONTH
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000025', @start - INTERVAL 18 MONTH
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000026', @start - INTERVAL 24 MONTH) AS older;
INSERT IGNORE INTO semesters_assignment (semester_id, position_id, member_ref)
SELECT s.id, a.position, a.member FROM semesters_semester s JOIN (
    SELECT '5a3e0000-0000-4000-8000-000000000023' AS semester, @senior AS position, '5a3e0000-0000-4000-8001-000000000106' AS member
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000023', @fuchsmajor, '5a3e0000-0000-4000-8001-000000000107'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000023', @scriptor, '5a3e0000-0000-4000-8000-000000000043'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000023', @ahx, '5a3e0000-0000-4000-8001-000000000116'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000024', @senior, '5a3e0000-0000-4000-8001-000000000105'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000024', @consenior, '5a3e0000-0000-4000-8001-000000000106'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000024', @fuchsmajor, '5a3e0000-0000-4000-8001-000000000104'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000024', @ahx, '5a3e0000-0000-4000-8001-000000000115'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000025', @senior, '5a3e0000-0000-4000-8001-000000000104'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000025', @scriptor, '5a3e0000-0000-4000-8001-000000000105'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000025', @hauswart, '5a3e0000-0000-4000-8001-000000000107'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000025', @ahx, '5a3e0000-0000-4000-8001-000000000115'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000026', @senior, '5a3e0000-0000-4000-8001-000000000107'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000026', @fuchsmajor, '5a3e0000-0000-4000-8001-000000000105'
    UNION ALL SELECT '5a3e0000-0000-4000-8000-000000000026', @ahx, '5a3e0000-0000-4000-8001-000000000113') AS a
ON a.semester = s.id;

-- Verteiler (PRD 014): every member status may choose its own.
INSERT IGNORE INTO access_group_permission (group_ref, permission)
SELECT CONCAT('members.status:', id), 'distributionLists.own.manage' FROM members_status WHERE id IN (@fux, @bursch, @ib, @ah);

-- Photos (ADR 048): every member status may upload, the Senior manages
-- all photos and their visibility.
INSERT IGNORE INTO access_group_permission (group_ref, permission)
SELECT CONCAT('members.status:', id), 'photos.own.manage' FROM members_status WHERE id IN (@fux, @bursch, @ib, @ah);
INSERT IGNORE INTO access_group_permission (group_ref, permission) VALUES
    (CONCAT('semesters.position:', @senior), 'photos.all.manage'),
    (CONCAT('semesters.position:', @senior), 'photos.visibility.manage');

-- Past events in every semester, each with photos of the four account
-- holders; some photos have no capture time, some of public events are
-- public. Like profile pictures, the files are copied by
-- load-sample-data.sh, from docker/dev/sample-event-photos/.
SET @x10 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 25 DAY, '11:00:00'), 'Europe/Berlin', 'UTC');
SET @x08 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 28 DAY, '18:00:00'), 'Europe/Berlin', 'UTC');
SET @e20 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 45 DAY, '20:15:00'), 'Europe/Berlin', 'UTC');
SET @e21 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 120 DAY, '18:00:00'), 'Europe/Berlin', 'UTC');
SET @e22 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 155 DAY, '10:00:00'), 'Europe/Berlin', 'UTC');
SET @e23 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 200 DAY, '20:15:00'), 'Europe/Berlin', 'UTC');
SET @e24 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 235 DAY, '20:15:00'), 'Europe/Berlin', 'UTC');
SET @e25 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 370 DAY, '20:15:00'), 'Europe/Berlin', 'UTC');
SET @e26 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 385 DAY, '19:00:00'), 'Europe/Berlin', 'UTC');
SET @e27 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 392 DAY, '20:15:00'), 'Europe/Berlin', 'UTC');
SET @e28 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 520 DAY, '16:00:00'), 'Europe/Berlin', 'UTC');
SET @e29 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 560 DAY, '14:00:00'), 'Europe/Berlin', 'UTC');
SET @e30 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 730 DAY, '18:00:00'), 'Europe/Berlin', 'UTC');
SET @e31 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 735 DAY, '20:15:00'), 'Europe/Berlin', 'UTC');
SET @e32 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 850 DAY, '18:00:00'), 'Europe/Berlin', 'UTC');
SET @e33 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 890 DAY, '18:00:00'), 'Europe/Berlin', 'UTC');
INSERT IGNORE INTO events_event (id, title, description, location_name, address, dress_code, starts_at, ends_at, all_day, is_public, obligation_id, slug,
    cancelled_at, sequence, created_at, updated_at) VALUES
    ('5a3e0000-0000-4000-8002-000000000020', 'Exkneipe', 'Zum Semesterende mit Damen.', 'Kneipsaal', '', 'Couleur', @e20, @e20 + INTERVAL 240 MINUTE, 0, 0, @ho,
        CONCAT(DATE(@e20), '-exkneipe'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000021', 'Stiftungsfest', 'Festkommers, Ball und Frühschoppen.', 'Festsaal am Schloss', 'Schlossplatz 2, 48149 Münster', 'Vollwichs', @e21, @e21 + INTERVAL 360 MINUTE, 0, 1, @ho,
        CONCAT(DATE(@e21), '-stiftungsfest'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000022', 'Sommerwanderung', 'Durch die Baumberge, mit Picknick.', 'Longinusturm', 'Baumberge, 48301 Nottuln', 'Wanderschuhe', @e22, @e22 + INTERVAL 420 MINUTE, 0, 0, @io,
        CONCAT(DATE(@e22), '-sommerwanderung'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000023', 'Antrittskneipe', 'Zum Semesterbeginn.', 'Kneipsaal', '', 'Couleur', @e23, @e23 + INTERVAL 240 MINUTE, 0, 0, @ho,
        CONCAT(DATE(@e23), '-antrittskneipe'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000024', 'Exkneipe', 'Zum Semesterende.', 'Kneipsaal', '', 'Couleur', @e24, @e24 + INTERVAL 240 MINUTE, 0, 0, @ho,
        CONCAT(DATE(@e24), '-exkneipe'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000025', 'Weihnachtskneipe', 'Mit Damen und Gästen.', 'Kneipsaal', '', 'Vollwichs', @e25, @e25 + INTERVAL 240 MINUTE, 0, 1, @ho,
        CONCAT(DATE(@e25), '-weihnachtskneipe'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000026', 'Nikolausabend', 'Der Nikolaus kommt ins Haus.', 'Verbindungshaus', '', '', @e26, @e26 + INTERVAL 180 MINUTE, 0, 0, @io,
        CONCAT(DATE(@e26), '-nikolausabend'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000027', 'Antrittskneipe', 'Zum Semesterbeginn.', 'Kneipsaal', '', 'Couleur', @e27, @e27 + INTERVAL 240 MINUTE, 0, 0, @ho,
        CONCAT(DATE(@e27), '-antrittskneipe'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000028', 'Sommerfest', 'Grill, Musik und Garten.', 'Garten am Haus', '', '', @e28, @e28 + INTERVAL 360 MINUTE, 0, 1, @io,
        CONCAT(DATE(@e28), '-sommerfest'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000029', 'Bootstour auf dem Aasee', 'Tretboote und Picknick.', 'Aasee', 'Annette-Allee, 48149 Münster', '', @e29, @e29 + INTERVAL 240 MINUTE, 0, 0, @io,
        CONCAT(DATE(@e29), '-bootstour-auf-dem-aasee'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000030', 'Glühweinabend', 'Auf der Terrasse, mit Feuerschale.', 'Verbindungshaus', '', '', @e30, @e30 + INTERVAL 240 MINUTE, 0, 0, @io,
        CONCAT(DATE(@e30), '-gluehweinabend'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000031', 'Weihnachtskneipe', 'Mit Damen und Gästen.', 'Kneipsaal', '', 'Vollwichs', @e31, @e31 + INTERVAL 240 MINUTE, 0, 1, @ho,
        CONCAT(DATE(@e31), '-weihnachtskneipe'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000032', 'Stiftungsfest', 'Festkommers und Ball.', 'Festsaal am Schloss', 'Schlossplatz 2, 48149 Münster', 'Vollwichs', @e32, @e32 + INTERVAL 360 MINUTE, 0, 1, @ho,
        CONCAT(DATE(@e32), '-stiftungsfest'), NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8002-000000000033', 'Grillabend', '', 'Garten am Haus', '', '', @e33, @e33 + INTERVAL 240 MINUTE, 0, 0, @io,
        CONCAT(DATE(@e33), '-grillabend'), NULL, 0, @now, @now);
INSERT IGNORE INTO photos_photo (id, event_ref, is_public, taken_at, width, height, size, original_name, uploaded_by, uploaded_at) VALUES
    ('5a3e0000-0000-4000-8005-000000000001', '5a3e0000-0000-4000-8002-000000000010', 1, @x10 + INTERVAL 146 MINUTE, 1200, 800, 76742, 'IMG_5735.jpg', '5a3e0000-0000-4000-8000-000000000031', @x10 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000002', '5a3e0000-0000-4000-8002-000000000010', 1, @x10 + INTERVAL 227 MINUTE, 1200, 800, 73377, 'IMG_8037.jpg', '5a3e0000-0000-4000-8000-000000000034', @x10 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000003', '5a3e0000-0000-4000-8002-000000000010', 0, @x10 + INTERVAL 41 MINUTE, 1200, 800, 69006, 'IMG_4976.jpg', '5a3e0000-0000-4000-8000-000000000032', @x10 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000004', '5a3e0000-0000-4000-8002-000000000010', 1, @x10 + INTERVAL 49 MINUTE, 800, 1200, 64963, 'IMG_5557.jpg', '5a3e0000-0000-4000-8000-000000000031', @x10 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000005', '5a3e0000-0000-4000-8002-000000000010', 1, @x10 + INTERVAL 25 MINUTE, 1200, 800, 76362, 'IMG_9191.jpg', '5a3e0000-0000-4000-8000-000000000032', @x10 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000006', '5a3e0000-0000-4000-8002-000000000010', 1, @x10 + INTERVAL 261 MINUTE, 1200, 800, 74405, 'IMG_3879.jpg', '5a3e0000-0000-4000-8000-000000000032', @x10 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000007', '5a3e0000-0000-4000-8002-000000000010', 1, NULL, 1200, 800, 70373, 'IMG_2681.jpg', '5a3e0000-0000-4000-8000-000000000031', @x10 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000008', '5a3e0000-0000-4000-8002-000000000010', 1, NULL, 1200, 800, 73097, 'IMG_7520.jpg', '5a3e0000-0000-4000-8000-000000000032', @x10 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000009', '5a3e0000-0000-4000-8002-000000000010', 1, NULL, 800, 1200, 59651, 'IMG_9041.jpg', '5a3e0000-0000-4000-8000-000000000032', @x10 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000010', '5a3e0000-0000-4000-8002-000000000008', 0, @x08 + INTERVAL 36 MINUTE, 1200, 800, 68286, 'IMG_5468.jpg', '5a3e0000-0000-4000-8000-000000000032', @x08 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000011', '5a3e0000-0000-4000-8002-000000000008', 0, @x08 + INTERVAL 60 MINUTE, 1200, 800, 64318, 'IMG_1048.jpg', '5a3e0000-0000-4000-8000-000000000032', @x08 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000012', '5a3e0000-0000-4000-8002-000000000008', 0, @x08 + INTERVAL 84 MINUTE, 1200, 800, 64335, 'IMG_2495.jpg', '5a3e0000-0000-4000-8000-000000000031', @x08 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000013', '5a3e0000-0000-4000-8002-000000000008', 0, @x08 + INTERVAL 35 MINUTE, 1200, 800, 69825, 'IMG_5895.jpg', '5a3e0000-0000-4000-8000-000000000031', @x08 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000014', '5a3e0000-0000-4000-8002-000000000020', 0, @e20 + INTERVAL 129 MINUTE, 1200, 800, 72875, 'IMG_9153.jpg', '5a3e0000-0000-4000-8000-000000000032', @e20 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000015', '5a3e0000-0000-4000-8002-000000000020', 0, @e20 + INTERVAL 26 MINUTE, 1200, 800, 64882, 'IMG_6576.jpg', '5a3e0000-0000-4000-8000-000000000032', @e20 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000016', '5a3e0000-0000-4000-8002-000000000020', 0, @e20 + INTERVAL 32 MINUTE, 1200, 800, 66283, 'IMG_6391.jpg', '5a3e0000-0000-4000-8000-000000000032', @e20 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000017', '5a3e0000-0000-4000-8002-000000000020', 0, @e20 + INTERVAL 62 MINUTE, 1200, 800, 69605, 'IMG_2692.jpg', '5a3e0000-0000-4000-8000-000000000031', @e20 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000018', '5a3e0000-0000-4000-8002-000000000020', 0, @e20 + INTERVAL 226 MINUTE, 800, 1200, 62344, 'IMG_1911.jpg', '5a3e0000-0000-4000-8000-000000000033', @e20 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000019', '5a3e0000-0000-4000-8002-000000000020', 0, @e20 + INTERVAL 158 MINUTE, 1200, 800, 65982, 'IMG_1115.jpg', '5a3e0000-0000-4000-8000-000000000032', @e20 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000020', '5a3e0000-0000-4000-8002-000000000020', 0, @e20 + INTERVAL 99 MINUTE, 800, 1200, 54961, 'IMG_3486.jpg', '5a3e0000-0000-4000-8000-000000000034', @e20 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000021', '5a3e0000-0000-4000-8002-000000000020', 0, @e20 + INTERVAL 196 MINUTE, 1200, 800, 71343, 'IMG_6726.jpg', '5a3e0000-0000-4000-8000-000000000032', @e20 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000022', '5a3e0000-0000-4000-8002-000000000020', 0, @e20 + INTERVAL 10 MINUTE, 800, 1200, 58014, 'IMG_3610.jpg', '5a3e0000-0000-4000-8000-000000000033', @e20 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000023', '5a3e0000-0000-4000-8002-000000000020', 0, NULL, 1200, 800, 68750, 'IMG_9940.jpg', '5a3e0000-0000-4000-8000-000000000033', @e20 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000024', '5a3e0000-0000-4000-8002-000000000021', 1, @e21 + INTERVAL 143 MINUTE, 1200, 800, 70538, 'IMG_5265.jpg', '5a3e0000-0000-4000-8000-000000000034', @e21 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000025', '5a3e0000-0000-4000-8002-000000000021', 1, @e21 + INTERVAL 356 MINUTE, 800, 1200, 56926, 'IMG_6591.jpg', '5a3e0000-0000-4000-8000-000000000032', @e21 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000026', '5a3e0000-0000-4000-8002-000000000021', 0, @e21 + INTERVAL 89 MINUTE, 1200, 800, 65536, 'IMG_3741.jpg', '5a3e0000-0000-4000-8000-000000000032', @e21 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000027', '5a3e0000-0000-4000-8002-000000000021', 0, @e21 + INTERVAL 151 MINUTE, 1200, 800, 71791, 'IMG_6635.jpg', '5a3e0000-0000-4000-8000-000000000031', @e21 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000028', '5a3e0000-0000-4000-8002-000000000021', 1, @e21 + INTERVAL 307 MINUTE, 1200, 800, 67180, 'IMG_1856.jpg', '5a3e0000-0000-4000-8000-000000000034', @e21 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000029', '5a3e0000-0000-4000-8002-000000000021', 1, @e21 + INTERVAL 145 MINUTE, 800, 1200, 67378, 'IMG_8045.jpg', '5a3e0000-0000-4000-8000-000000000034', @e21 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000030', '5a3e0000-0000-4000-8002-000000000021', 0, NULL, 800, 1200, 64650, 'IMG_1022.jpg', '5a3e0000-0000-4000-8000-000000000034', @e21 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000031', '5a3e0000-0000-4000-8002-000000000021', 0, @e21 + INTERVAL 105 MINUTE, 1200, 800, 64598, 'IMG_6293.jpg', '5a3e0000-0000-4000-8000-000000000033', @e21 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000032', '5a3e0000-0000-4000-8002-000000000021', 1, @e21 + INTERVAL 118 MINUTE, 1200, 800, 62018, 'IMG_3892.jpg', '5a3e0000-0000-4000-8000-000000000031', @e21 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000033', '5a3e0000-0000-4000-8002-000000000021', 0, NULL, 1200, 800, 68783, 'IMG_8201.jpg', '5a3e0000-0000-4000-8000-000000000034', @e21 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000034', '5a3e0000-0000-4000-8002-000000000021', 1, @e21 + INTERVAL 9 MINUTE, 1200, 800, 68903, 'IMG_8026.jpg', '5a3e0000-0000-4000-8000-000000000033', @e21 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000035', '5a3e0000-0000-4000-8002-000000000021', 1, @e21 + INTERVAL 284 MINUTE, 1200, 800, 70621, 'IMG_3147.jpg', '5a3e0000-0000-4000-8000-000000000034', @e21 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000036', '5a3e0000-0000-4000-8002-000000000021', 0, @e21 + INTERVAL 118 MINUTE, 1200, 800, 67101, 'IMG_7972.jpg', '5a3e0000-0000-4000-8000-000000000031', @e21 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000037', '5a3e0000-0000-4000-8002-000000000021', 0, @e21 + INTERVAL 176 MINUTE, 1200, 800, 69938, 'IMG_5925.jpg', '5a3e0000-0000-4000-8000-000000000031', @e21 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000038', '5a3e0000-0000-4000-8002-000000000022', 0, @e22 + INTERVAL 299 MINUTE, 1200, 800, 79389, 'IMG_9132.jpg', '5a3e0000-0000-4000-8000-000000000034', @e22 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000039', '5a3e0000-0000-4000-8002-000000000022', 0, @e22 + INTERVAL 364 MINUTE, 1200, 800, 78119, 'IMG_6004.jpg', '5a3e0000-0000-4000-8000-000000000031', @e22 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000040', '5a3e0000-0000-4000-8002-000000000022', 0, @e22 + INTERVAL 73 MINUTE, 1200, 800, 72695, 'IMG_4198.jpg', '5a3e0000-0000-4000-8000-000000000033', @e22 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000041', '5a3e0000-0000-4000-8002-000000000022', 0, @e22 + INTERVAL 70 MINUTE, 1200, 800, 75253, 'IMG_9009.jpg', '5a3e0000-0000-4000-8000-000000000034', @e22 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000042', '5a3e0000-0000-4000-8002-000000000022', 0, @e22 + INTERVAL 362 MINUTE, 800, 1200, 59429, 'IMG_4232.jpg', '5a3e0000-0000-4000-8000-000000000034', @e22 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000043', '5a3e0000-0000-4000-8002-000000000022', 0, @e22 + INTERVAL 193 MINUTE, 1200, 800, 70089, 'IMG_7511.jpg', '5a3e0000-0000-4000-8000-000000000032', @e22 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000044', '5a3e0000-0000-4000-8002-000000000022', 0, @e22 + INTERVAL 86 MINUTE, 1200, 800, 82158, 'IMG_3390.jpg', '5a3e0000-0000-4000-8000-000000000033', @e22 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000045', '5a3e0000-0000-4000-8002-000000000022', 0, @e22 + INTERVAL 159 MINUTE, 1200, 800, 70770, 'IMG_4274.jpg', '5a3e0000-0000-4000-8000-000000000034', @e22 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000046', '5a3e0000-0000-4000-8002-000000000023', 0, @e23 + INTERVAL 123 MINUTE, 1200, 800, 63764, 'IMG_4033.jpg', '5a3e0000-0000-4000-8000-000000000031', @e23 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000047', '5a3e0000-0000-4000-8002-000000000023', 0, @e23 + INTERVAL 33 MINUTE, 1200, 800, 68724, 'IMG_7140.jpg', '5a3e0000-0000-4000-8000-000000000031', @e23 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000048', '5a3e0000-0000-4000-8002-000000000023', 0, NULL, 1200, 800, 68832, 'IMG_5758.jpg', '5a3e0000-0000-4000-8000-000000000033', @e23 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000049', '5a3e0000-0000-4000-8002-000000000023', 0, @e23 + INTERVAL 219 MINUTE, 1200, 800, 70796, 'IMG_2706.jpg', '5a3e0000-0000-4000-8000-000000000034', @e23 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000050', '5a3e0000-0000-4000-8002-000000000023', 0, @e23 + INTERVAL 218 MINUTE, 800, 1200, 66322, 'IMG_3846.jpg', '5a3e0000-0000-4000-8000-000000000031', @e23 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000051', '5a3e0000-0000-4000-8002-000000000023', 0, @e23 + INTERVAL 135 MINUTE, 1200, 800, 65859, 'IMG_9143.jpg', '5a3e0000-0000-4000-8000-000000000031', @e23 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000052', '5a3e0000-0000-4000-8002-000000000023', 0, @e23 + INTERVAL 238 MINUTE, 1200, 800, 73897, 'IMG_9186.jpg', '5a3e0000-0000-4000-8000-000000000032', @e23 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000053', '5a3e0000-0000-4000-8002-000000000024', 0, @e24 + INTERVAL 209 MINUTE, 1200, 800, 66328, 'IMG_2543.jpg', '5a3e0000-0000-4000-8000-000000000032', @e24 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000054', '5a3e0000-0000-4000-8002-000000000024', 0, @e24 + INTERVAL 48 MINUTE, 800, 1200, 61649, 'IMG_3032.jpg', '5a3e0000-0000-4000-8000-000000000032', @e24 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000055', '5a3e0000-0000-4000-8002-000000000024', 0, @e24 + INTERVAL 55 MINUTE, 800, 1200, 59527, 'IMG_8013.jpg', '5a3e0000-0000-4000-8000-000000000033', @e24 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000056', '5a3e0000-0000-4000-8002-000000000024', 0, @e24 + INTERVAL 206 MINUTE, 1200, 800, 65189, 'IMG_7615.jpg', '5a3e0000-0000-4000-8000-000000000032', @e24 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000057', '5a3e0000-0000-4000-8002-000000000024', 0, @e24 + INTERVAL 127 MINUTE, 1200, 800, 66764, 'IMG_8437.jpg', '5a3e0000-0000-4000-8000-000000000031', @e24 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000058', '5a3e0000-0000-4000-8002-000000000024', 0, @e24 + INTERVAL 45 MINUTE, 1200, 800, 67772, 'IMG_1460.jpg', '5a3e0000-0000-4000-8000-000000000031', @e24 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000059', '5a3e0000-0000-4000-8002-000000000025', 0, @e25 + INTERVAL 100 MINUTE, 1200, 800, 76628, 'IMG_4646.jpg', '5a3e0000-0000-4000-8000-000000000034', @e25 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000060', '5a3e0000-0000-4000-8002-000000000025', 1, @e25 + INTERVAL 224 MINUTE, 1200, 800, 77943, 'IMG_1017.jpg', '5a3e0000-0000-4000-8000-000000000031', @e25 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000061', '5a3e0000-0000-4000-8002-000000000025', 0, @e25 + INTERVAL 79 MINUTE, 1200, 800, 69023, 'IMG_4882.jpg', '5a3e0000-0000-4000-8000-000000000033', @e25 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000062', '5a3e0000-0000-4000-8002-000000000025', 1, @e25 + INTERVAL 68 MINUTE, 1200, 800, 76823, 'IMG_2109.jpg', '5a3e0000-0000-4000-8000-000000000032', @e25 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000063', '5a3e0000-0000-4000-8002-000000000025', 0, @e25 + INTERVAL 48 MINUTE, 1200, 800, 68848, 'IMG_1181.jpg', '5a3e0000-0000-4000-8000-000000000031', @e25 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000064', '5a3e0000-0000-4000-8002-000000000025', 1, NULL, 800, 1200, 65459, 'IMG_6441.jpg', '5a3e0000-0000-4000-8000-000000000034', @e25 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000065', '5a3e0000-0000-4000-8002-000000000025', 1, @e25 + INTERVAL 162 MINUTE, 1200, 800, 76820, 'IMG_6415.jpg', '5a3e0000-0000-4000-8000-000000000031', @e25 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000066', '5a3e0000-0000-4000-8002-000000000025', 1, NULL, 800, 1200, 66555, 'IMG_4556.jpg', '5a3e0000-0000-4000-8000-000000000032', @e25 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000067', '5a3e0000-0000-4000-8002-000000000025', 1, @e25 + INTERVAL 240 MINUTE, 1200, 800, 78177, 'IMG_4783.jpg', '5a3e0000-0000-4000-8000-000000000034', @e25 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000068', '5a3e0000-0000-4000-8002-000000000025', 0, @e25 + INTERVAL 16 MINUTE, 1200, 800, 76400, 'IMG_7972.jpg', '5a3e0000-0000-4000-8000-000000000032', @e25 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000069', '5a3e0000-0000-4000-8002-000000000025', 0, @e25 + INTERVAL 165 MINUTE, 800, 1200, 67765, 'IMG_2935.jpg', '5a3e0000-0000-4000-8000-000000000034', @e25 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000070', '5a3e0000-0000-4000-8002-000000000026', 0, @e26 + INTERVAL 70 MINUTE, 1200, 800, 67913, 'IMG_1711.jpg', '5a3e0000-0000-4000-8000-000000000032', @e26 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000071', '5a3e0000-0000-4000-8002-000000000026', 0, NULL, 1200, 800, 74334, 'IMG_7657.jpg', '5a3e0000-0000-4000-8000-000000000031', @e26 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000072', '5a3e0000-0000-4000-8002-000000000026', 0, @e26 + INTERVAL 18 MINUTE, 1200, 800, 70481, 'IMG_7395.jpg', '5a3e0000-0000-4000-8000-000000000034', @e26 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000073', '5a3e0000-0000-4000-8002-000000000026', 0, @e26 + INTERVAL 103 MINUTE, 1200, 800, 67321, 'IMG_3799.jpg', '5a3e0000-0000-4000-8000-000000000034', @e26 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000074', '5a3e0000-0000-4000-8002-000000000026', 0, @e26 + INTERVAL 143 MINUTE, 1200, 800, 72141, 'IMG_9703.jpg', '5a3e0000-0000-4000-8000-000000000034', @e26 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000075', '5a3e0000-0000-4000-8002-000000000026', 0, @e26 + INTERVAL 118 MINUTE, 800, 1200, 63081, 'IMG_4504.jpg', '5a3e0000-0000-4000-8000-000000000031', @e26 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000076', '5a3e0000-0000-4000-8002-000000000027', 0, @e27 + INTERVAL 230 MINUTE, 800, 1200, 58956, 'IMG_9355.jpg', '5a3e0000-0000-4000-8000-000000000031', @e27 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000077', '5a3e0000-0000-4000-8002-000000000027', 0, @e27 + INTERVAL 226 MINUTE, 800, 1200, 66863, 'IMG_9805.jpg', '5a3e0000-0000-4000-8000-000000000031', @e27 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000078', '5a3e0000-0000-4000-8002-000000000027', 0, @e27 + INTERVAL 106 MINUTE, 1200, 800, 74041, 'IMG_3114.jpg', '5a3e0000-0000-4000-8000-000000000034', @e27 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000079', '5a3e0000-0000-4000-8002-000000000027', 0, @e27 + INTERVAL 102 MINUTE, 800, 1200, 58620, 'IMG_6915.jpg', '5a3e0000-0000-4000-8000-000000000031', @e27 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000080', '5a3e0000-0000-4000-8002-000000000027', 0, @e27 + INTERVAL 66 MINUTE, 1200, 800, 64116, 'IMG_5131.jpg', '5a3e0000-0000-4000-8000-000000000032', @e27 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000081', '5a3e0000-0000-4000-8002-000000000028', 1, @e28 + INTERVAL 54 MINUTE, 800, 1200, 65047, 'IMG_7475.jpg', '5a3e0000-0000-4000-8000-000000000033', @e28 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000082', '5a3e0000-0000-4000-8002-000000000028', 0, NULL, 1200, 800, 76142, 'IMG_6805.jpg', '5a3e0000-0000-4000-8000-000000000034', @e28 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000083', '5a3e0000-0000-4000-8002-000000000028', 1, NULL, 800, 1200, 65165, 'IMG_8036.jpg', '5a3e0000-0000-4000-8000-000000000031', @e28 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000084', '5a3e0000-0000-4000-8002-000000000028', 0, @e28 + INTERVAL 264 MINUTE, 1200, 800, 73729, 'IMG_9007.jpg', '5a3e0000-0000-4000-8000-000000000032', @e28 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000085', '5a3e0000-0000-4000-8002-000000000028', 1, @e28 + INTERVAL 305 MINUTE, 1200, 800, 62259, 'IMG_2379.jpg', '5a3e0000-0000-4000-8000-000000000032', @e28 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000086', '5a3e0000-0000-4000-8002-000000000028', 0, @e28 + INTERVAL 159 MINUTE, 800, 1200, 67989, 'IMG_4127.jpg', '5a3e0000-0000-4000-8000-000000000034', @e28 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000087', '5a3e0000-0000-4000-8002-000000000028', 1, @e28 + INTERVAL 133 MINUTE, 1200, 800, 72863, 'IMG_9806.jpg', '5a3e0000-0000-4000-8000-000000000032', @e28 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000088', '5a3e0000-0000-4000-8002-000000000028', 0, NULL, 1200, 800, 71135, 'IMG_1671.jpg', '5a3e0000-0000-4000-8000-000000000034', @e28 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000089', '5a3e0000-0000-4000-8002-000000000028', 0, @e28 + INTERVAL 216 MINUTE, 1200, 800, 72807, 'IMG_3174.jpg', '5a3e0000-0000-4000-8000-000000000031', @e28 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000090', '5a3e0000-0000-4000-8002-000000000028', 1, NULL, 1200, 800, 71651, 'IMG_2865.jpg', '5a3e0000-0000-4000-8000-000000000031', @e28 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000091', '5a3e0000-0000-4000-8002-000000000028', 1, @e28 + INTERVAL 179 MINUTE, 800, 1200, 61688, 'IMG_2186.jpg', '5a3e0000-0000-4000-8000-000000000034', @e28 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000092', '5a3e0000-0000-4000-8002-000000000028', 0, @e28 + INTERVAL 297 MINUTE, 1200, 800, 75737, 'IMG_9984.jpg', '5a3e0000-0000-4000-8000-000000000033', @e28 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000093', '5a3e0000-0000-4000-8002-000000000029', 0, @e29 + INTERVAL 159 MINUTE, 1200, 800, 75566, 'IMG_6950.jpg', '5a3e0000-0000-4000-8000-000000000034', @e29 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000094', '5a3e0000-0000-4000-8002-000000000029', 0, @e29 + INTERVAL 235 MINUTE, 800, 1200, 64671, 'IMG_5986.jpg', '5a3e0000-0000-4000-8000-000000000032', @e29 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000095', '5a3e0000-0000-4000-8002-000000000029', 0, @e29 + INTERVAL 161 MINUTE, 1200, 800, 84400, 'IMG_7070.jpg', '5a3e0000-0000-4000-8000-000000000032', @e29 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000096', '5a3e0000-0000-4000-8002-000000000029', 0, @e29 + INTERVAL 99 MINUTE, 1200, 800, 72752, 'IMG_8020.jpg', '5a3e0000-0000-4000-8000-000000000034', @e29 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000097', '5a3e0000-0000-4000-8002-000000000029', 0, @e29 + INTERVAL 91 MINUTE, 1200, 800, 70535, 'IMG_5617.jpg', '5a3e0000-0000-4000-8000-000000000033', @e29 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000098', '5a3e0000-0000-4000-8002-000000000029', 0, @e29 + INTERVAL 48 MINUTE, 1200, 800, 79940, 'IMG_9196.jpg', '5a3e0000-0000-4000-8000-000000000033', @e29 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000099', '5a3e0000-0000-4000-8002-000000000029', 0, @e29 + INTERVAL 72 MINUTE, 1200, 800, 75603, 'IMG_8413.jpg', '5a3e0000-0000-4000-8000-000000000031', @e29 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000100', '5a3e0000-0000-4000-8002-000000000030', 0, @e30 + INTERVAL 175 MINUTE, 1200, 800, 76235, 'IMG_8478.jpg', '5a3e0000-0000-4000-8000-000000000033', @e30 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000101', '5a3e0000-0000-4000-8002-000000000030', 0, @e30 + INTERVAL 218 MINUTE, 1200, 800, 73668, 'IMG_5990.jpg', '5a3e0000-0000-4000-8000-000000000032', @e30 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000102', '5a3e0000-0000-4000-8002-000000000030', 0, @e30 + INTERVAL 29 MINUTE, 1200, 800, 81014, 'IMG_7942.jpg', '5a3e0000-0000-4000-8000-000000000033', @e30 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000103', '5a3e0000-0000-4000-8002-000000000030', 0, @e30 + INTERVAL 117 MINUTE, 1200, 800, 69274, 'IMG_9325.jpg', '5a3e0000-0000-4000-8000-000000000032', @e30 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000104', '5a3e0000-0000-4000-8002-000000000030', 0, @e30 + INTERVAL 192 MINUTE, 1200, 800, 78639, 'IMG_9862.jpg', '5a3e0000-0000-4000-8000-000000000031', @e30 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000105', '5a3e0000-0000-4000-8002-000000000030', 0, @e30 + INTERVAL 100 MINUTE, 800, 1200, 59481, 'IMG_7171.jpg', '5a3e0000-0000-4000-8000-000000000034', @e30 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000106', '5a3e0000-0000-4000-8002-000000000031', 0, @e31 + INTERVAL 150 MINUTE, 1200, 800, 76731, 'IMG_1310.jpg', '5a3e0000-0000-4000-8000-000000000033', @e31 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000107', '5a3e0000-0000-4000-8002-000000000031', 1, @e31 + INTERVAL 220 MINUTE, 1200, 800, 77417, 'IMG_7414.jpg', '5a3e0000-0000-4000-8000-000000000032', @e31 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000108', '5a3e0000-0000-4000-8002-000000000031', 1, NULL, 1200, 800, 74022, 'IMG_3045.jpg', '5a3e0000-0000-4000-8000-000000000033', @e31 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000109', '5a3e0000-0000-4000-8002-000000000031', 1, @e31 + INTERVAL 176 MINUTE, 1200, 800, 76159, 'IMG_8684.jpg', '5a3e0000-0000-4000-8000-000000000034', @e31 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000110', '5a3e0000-0000-4000-8002-000000000031', 1, @e31 + INTERVAL 41 MINUTE, 1200, 800, 75055, 'IMG_6633.jpg', '5a3e0000-0000-4000-8000-000000000032', @e31 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000111', '5a3e0000-0000-4000-8002-000000000031', 0, @e31 + INTERVAL 51 MINUTE, 1200, 800, 74730, 'IMG_6157.jpg', '5a3e0000-0000-4000-8000-000000000032', @e31 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000112', '5a3e0000-0000-4000-8002-000000000031', 1, @e31 + INTERVAL 45 MINUTE, 1200, 800, 70950, 'IMG_7082.jpg', '5a3e0000-0000-4000-8000-000000000031', @e31 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000113', '5a3e0000-0000-4000-8002-000000000031', 1, @e31 + INTERVAL 228 MINUTE, 1200, 800, 74025, 'IMG_5068.jpg', '5a3e0000-0000-4000-8000-000000000034', @e31 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000114', '5a3e0000-0000-4000-8002-000000000032', 1, NULL, 1200, 800, 71365, 'IMG_9019.jpg', '5a3e0000-0000-4000-8000-000000000031', @e32 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000115', '5a3e0000-0000-4000-8002-000000000032', 1, @e32 + INTERVAL 131 MINUTE, 1200, 800, 68017, 'IMG_2788.jpg', '5a3e0000-0000-4000-8000-000000000032', @e32 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000116', '5a3e0000-0000-4000-8002-000000000032', 0, @e32 + INTERVAL 46 MINUTE, 1200, 800, 68537, 'IMG_1995.jpg', '5a3e0000-0000-4000-8000-000000000032', @e32 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000117', '5a3e0000-0000-4000-8002-000000000032', 1, @e32 + INTERVAL 178 MINUTE, 1200, 800, 69355, 'IMG_9519.jpg', '5a3e0000-0000-4000-8000-000000000032', @e32 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000118', '5a3e0000-0000-4000-8002-000000000032', 1, @e32 + INTERVAL 307 MINUTE, 800, 1200, 58040, 'IMG_1740.jpg', '5a3e0000-0000-4000-8000-000000000033', @e32 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000119', '5a3e0000-0000-4000-8002-000000000032', 1, @e32 + INTERVAL 163 MINUTE, 800, 1200, 61948, 'IMG_5304.jpg', '5a3e0000-0000-4000-8000-000000000033', @e32 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000120', '5a3e0000-0000-4000-8002-000000000032', 1, @e32 + INTERVAL 360 MINUTE, 1200, 800, 73092, 'IMG_3942.jpg', '5a3e0000-0000-4000-8000-000000000034', @e32 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000121', '5a3e0000-0000-4000-8002-000000000032', 1, @e32 + INTERVAL 38 MINUTE, 800, 1200, 63821, 'IMG_7165.jpg', '5a3e0000-0000-4000-8000-000000000033', @e32 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000122', '5a3e0000-0000-4000-8002-000000000032', 1, @e32 + INTERVAL 198 MINUTE, 1200, 800, 67948, 'IMG_7214.jpg', '5a3e0000-0000-4000-8000-000000000034', @e32 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000123', '5a3e0000-0000-4000-8002-000000000032', 0, @e32 + INTERVAL 289 MINUTE, 1200, 800, 74248, 'IMG_8476.jpg', '5a3e0000-0000-4000-8000-000000000032', @e32 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000124', '5a3e0000-0000-4000-8002-000000000033', 0, @e33 + INTERVAL 237 MINUTE, 1200, 800, 74600, 'IMG_7010.jpg', '5a3e0000-0000-4000-8000-000000000031', @e33 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000125', '5a3e0000-0000-4000-8002-000000000033', 0, @e33 + INTERVAL 134 MINUTE, 1200, 800, 64040, 'IMG_5825.jpg', '5a3e0000-0000-4000-8000-000000000034', @e33 + INTERVAL 3 DAY),
    ('5a3e0000-0000-4000-8005-000000000126', '5a3e0000-0000-4000-8002-000000000033', 0, @e33 + INTERVAL 148 MINUTE, 1200, 800, 72219, 'IMG_4866.jpg', '5a3e0000-0000-4000-8000-000000000031', @e33 + INTERVAL 1 DAY),
    ('5a3e0000-0000-4000-8005-000000000127', '5a3e0000-0000-4000-8002-000000000033', 0, NULL, 1200, 800, 61891, 'IMG_7874.jpg', '5a3e0000-0000-4000-8000-000000000031', @e33 + INTERVAL 2 DAY),
    ('5a3e0000-0000-4000-8005-000000000128', '5a3e0000-0000-4000-8002-000000000033', 0, @e33 + INTERVAL 188 MINUTE, 1200, 800, 68423, 'IMG_5554.jpg', '5a3e0000-0000-4000-8000-000000000032', @e33 + INTERVAL 3 DAY);

-- Korporationen of the register (PRD 015), all invented, in colours of the
-- palette the migration ships; the Ortszirkel has none. Every member
-- status sees the register, the Senior manages it.
INSERT IGNORE INTO access_group_permission (group_ref, permission)
SELECT CONCAT('members.status:', id), 'organizations.view' FROM members_status WHERE id IN (@fux, @bursch, @ib, @ah);
INSERT IGNORE INTO access_group_permission (group_ref, permission) VALUES (CONCAT('semesters.position:', @senior), 'organizations.manage');
INSERT IGNORE INTO organizations_organization (id, slug, name, abbreviation, type, umbrella, city, founded_year, status) VALUES
    ('5a3e0000-0000-4000-8006-000000000001', 'musteria-bonn', 'Musteria', 'Mu', 'KStV', 'KV', 'Bonn', 1863, 'active'),
    ('5a3e0000-0000-4000-8006-000000000002', 'exemplaria-koeln', 'Exemplaria', 'Ex', 'KStV', 'KV', 'Köln', 1887, 'active'),
    ('5a3e0000-0000-4000-8006-000000000003', 'probandia-goettingen', 'Probandia', 'Pr', 'AV', 'CV', 'Göttingen', 1902, 'active'),
    ('5a3e0000-0000-4000-8006-000000000004', 'altmusteria-muenster', 'Altmusteria', 'AMu', 'KStV', 'KV', 'Münster', 1911, 'suspended'),
    ('5a3e0000-0000-4000-8006-000000000005', 'ortszirkel-kleeblatt-warendorf', 'Kleeblatt', NULL, 'Ortszirkel', 'KV', 'Warendorf', 1926, 'active');
INSERT IGNORE INTO organizations_stripe (organization_id, position, colour_id) VALUES
    ('5a3e0000-0000-4000-8006-000000000001', 0, 'c0100000-0000-4000-8000-000000000005'),
    ('5a3e0000-0000-4000-8006-000000000001', 1, 'c0100000-0000-4000-8000-000000000001'),
    ('5a3e0000-0000-4000-8006-000000000001', 2, 'c0100000-0000-4000-8000-000000000012'),
    ('5a3e0000-0000-4000-8006-000000000002', 0, 'c0100000-0000-4000-8000-000000000009'),
    ('5a3e0000-0000-4000-8006-000000000002', 1, 'c0100000-0000-4000-8000-000000000001'),
    ('5a3e0000-0000-4000-8006-000000000002', 2, 'c0100000-0000-4000-8000-000000000003'),
    ('5a3e0000-0000-4000-8006-000000000003', 0, 'c0100000-0000-4000-8000-000000000002'),
    ('5a3e0000-0000-4000-8006-000000000003', 1, 'c0100000-0000-4000-8000-000000000014'),
    ('5a3e0000-0000-4000-8006-000000000003', 2, 'c0100000-0000-4000-8000-000000000004'),
    ('5a3e0000-0000-4000-8006-000000000004', 0, 'c0100000-0000-4000-8000-000000000008'),
    ('5a3e0000-0000-4000-8006-000000000004', 1, 'c0100000-0000-4000-8000-000000000001');

-- Chargiertermine (PRD 016) around today: a timed one is stored in UTC, an
-- all-day one as midnight of its day (ADR 038). The first is older than
-- the year a feed goes back.
INSERT IGNORE INTO access_group_permission (group_ref, permission)
SELECT CONCAT('members.status:', id), 'chargieren.view' FROM members_status WHERE id IN (@bursch, @ib, @ah);
INSERT IGNORE INTO access_group_permission (group_ref, permission) VALUES (CONCAT('semesters.position:', @senior), 'chargieren.manage');
SET @c1 = CURDATE() - INTERVAL 400 DAY;
SET @c2 = CURDATE() - INTERVAL 170 DAY;
SET @c3 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 60 DAY, '20:15:00'), 'Europe/Berlin', 'UTC');
SET @c4 = CONVERT_TZ(TIMESTAMP(CURDATE() - INTERVAL 12 DAY, '10:00:00'), 'Europe/Berlin', 'UTC');
SET @c5 = CONVERT_TZ(TIMESTAMP(CURDATE() + INTERVAL 4 DAY, '19:00:00'), 'Europe/Berlin', 'UTC');
SET @c6 = CONVERT_TZ(TIMESTAMP(CURDATE() + INTERVAL 9 DAY, '20:00:00'), 'Europe/Berlin', 'UTC');
SET @c7 = CURDATE() + INTERVAL 16 DAY;
SET @c8 = CONVERT_TZ(TIMESTAMP(CURDATE() + INTERVAL 27 DAY, '18:00:00'), 'Europe/Berlin', 'UTC');
SET @c9 = CONVERT_TZ(TIMESTAMP(CURDATE() + INTERVAL 44 DAY, '20:15:00'), 'Europe/Berlin', 'UTC');
INSERT IGNORE INTO chargieren_date (id, slug, name, starts_at, all_day, location, dress_code, host_id, cancelled_at, sequence, created_at, updated_at) VALUES
    ('5a3e0000-0000-4000-8007-000000000001', CONCAT(DATE(@c1), '-124-stiftungsfest'), '124. Stiftungsfest', @c1, 1, '', 'Vollwichs', '5a3e0000-0000-4000-8006-000000000001', NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8007-000000000002', CONCAT(DATE(@c2), '-vertreterversammlung-des-kv'), 'Vertreterversammlung des KV', @c2, 1, 'Würzburg', 'Vollwichs', NULL, NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8007-000000000003', CONCAT(DATE(@c3), '-antrittskneipe'), 'Antrittskneipe', @c3, 0, 'Haus der Exemplaria', 'Couleur', '5a3e0000-0000-4000-8006-000000000002', NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8007-000000000004', CONCAT(DATE(@c4), '-festgottesdienst-im-dom'), 'Festgottesdienst im Dom', @c4, 0, 'St.-Paulus-Dom, Münster', 'Vollwichs', NULL, NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8007-000000000005', CONCAT(DATE(@c5), '-kreuzkneipe'), 'Kreuzkneipe', @c5, 0, 'Haus der Probandia', 'Couleur', '5a3e0000-0000-4000-8006-000000000003', NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8007-000000000006', CONCAT(DATE(@c6), '-burschungskneipe'), 'Burschungskneipe', @c6, 0, 'Haus der Exemplaria', 'Vollwichs', '5a3e0000-0000-4000-8006-000000000002', @now, 1, @now, @now),
    ('5a3e0000-0000-4000-8007-000000000007', CONCAT(DATE(@c7), '-125-stiftungsfest'), '125. Stiftungsfest', @c7, 1, 'Bad Godesberg', 'Vollwichs', '5a3e0000-0000-4000-8006-000000000001', NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8007-000000000008', CONCAT(DATE(@c8), '-kommers-des-ortskartells'), 'Kommers des Ortskartells', @c8, 0, 'Rathausfestsaal', 'Vollwichs', NULL, NULL, 0, @now, @now),
    ('5a3e0000-0000-4000-8007-000000000009', CONCAT(DATE(@c9), '-couleurabend'), 'Couleurabend', @c9, 0, 'Gasthof Zur Post', '', '5a3e0000-0000-4000-8006-000000000005', NULL, 0, @now, @now);
INSERT IGNORE INTO chargieren_participant (date_id, member_id) VALUES
    ('5a3e0000-0000-4000-8007-000000000001', '5a3e0000-0000-4000-8000-000000000043'),
    ('5a3e0000-0000-4000-8007-000000000001', '5a3e0000-0000-4000-8000-000000000044'),
    ('5a3e0000-0000-4000-8007-000000000001', '5a3e0000-0000-4000-8001-000000000105'),
    ('5a3e0000-0000-4000-8007-000000000002', '5a3e0000-0000-4000-8000-000000000044'),
    ('5a3e0000-0000-4000-8007-000000000003', '5a3e0000-0000-4000-8000-000000000042'),
    ('5a3e0000-0000-4000-8007-000000000003', '5a3e0000-0000-4000-8000-000000000043'),
    ('5a3e0000-0000-4000-8007-000000000003', '5a3e0000-0000-4000-8001-000000000104'),
    ('5a3e0000-0000-4000-8007-000000000003', '5a3e0000-0000-4000-8001-000000000106'),
    ('5a3e0000-0000-4000-8007-000000000005', '5a3e0000-0000-4000-8000-000000000042'),
    ('5a3e0000-0000-4000-8007-000000000005', '5a3e0000-0000-4000-8000-000000000043'),
    ('5a3e0000-0000-4000-8007-000000000006', '5a3e0000-0000-4000-8000-000000000042'),
    ('5a3e0000-0000-4000-8007-000000000006', '5a3e0000-0000-4000-8000-000000000044'),
    ('5a3e0000-0000-4000-8007-000000000007', '5a3e0000-0000-4000-8000-000000000043'),
    ('5a3e0000-0000-4000-8007-000000000007', '5a3e0000-0000-4000-8000-000000000044'),
    ('5a3e0000-0000-4000-8007-000000000007', '5a3e0000-0000-4000-8001-000000000104'),
    ('5a3e0000-0000-4000-8007-000000000007', '5a3e0000-0000-4000-8001-000000000105'),
    ('5a3e0000-0000-4000-8007-000000000008', '5a3e0000-0000-4000-8000-000000000042');

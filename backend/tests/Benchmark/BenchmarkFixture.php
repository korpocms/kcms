<?php

declare(strict_types=1);

namespace Kcms\Tests\Benchmark;

use Doctrine\DBAL\Connection;
use Kcms\Features\Files\DataAccess\ShardedFileBytes;
use Kcms\Features\Files\Domain\Model\NodeName;
use Psr\Log\NullLogger;

/**
 * The data of the benchmark installation (ADR 045): an association as old
 * as the oldest ones, up to 250 years, with one semester every half year,
 * the members of all those years, the Chargen and Ämter they held, and
 * the files and folders of its Dateiablage. The sizes are defined here
 * and nowhere else; they grow when PRDs describe larger associations.
 *
 * The rows are inserted with plain SQL in batches, because creating
 * thousands of them one by one through the facades would take minutes.
 * They hold what the features themselves would store: Chargen with a
 * Kürzel, every member with a status, file names with their key, and
 * the bytes of every file in the feature's storage.
 */
final class BenchmarkFixture
{
    public const int SEMESTERS = 500;

    public const int MEMBERS = 1_000;

    /** Chargen and Ämter held, spread evenly over the semesters. */
    public const int ASSIGNMENTS = 5_000;

    public const int FILES_AND_FOLDERS = 5_000;

    /** Folders among the files and folders: the roots and one folder per year in each. */
    public const int FOLDERS = 500;

    /** Files in the one large folder, the photos of the newest year. */
    public const int FILES_IN_LARGEST_FOLDER = 1_000;

    /** The first semester, a summer semester. */
    private const int FIRST_YEAR = 1777;

    private const array STATUSES = ['Fux', 'Bursch', 'Inaktiver Bursch', 'Alter Herr'];

    /** Kürzel => name; Chargen need a Kürzel. */
    private const array CHARGEN = ['x' => 'Senior', 'vx' => 'Consenior', 'FM' => 'Fuchsmajor', 'xx' => 'Schriftwart', 'xxx' => 'Kassenwart'];

    private const array AEMTER = ['Hauswart', 'Bierwart', 'Kneipwart', 'Archivar', 'Internetwart'];

    private const array FIRST_NAMES = ['Anton', 'Bernhard', 'Carl', 'Dietrich', 'Eberhard', 'Friedrich', 'Georg', 'Heinrich', 'Ignaz', 'Johann', 'Konrad', 'Ludwig', 'Maximilian', 'Nikolaus', 'Otto', 'Paul', 'Quirin', 'Rudolf', 'Sebastian', 'Theodor', 'Ulrich', 'Valentin', 'Wilhelm', 'Xaver', 'Benedikt', 'Clemens', 'Dominik', 'Felix', 'Gregor', 'Jakob', 'Leopold', 'Moritz', 'Philipp', 'Raphael', 'Simon', 'Tobias', 'Vinzenz', 'Anna', 'Maria', 'Sophie'];

    private const array LAST_NAMES = ['Müller', 'Schmidt', 'Schneider', 'Fischer', 'Weber', 'Meyer', 'Wagner', 'Becker', 'Schulz', 'Hoffmann', 'Schäfer', 'Koch', 'Bauer', 'Richter', 'Klein', 'Wolf', 'Schröder', 'Neumann', 'Schwarz', 'Zimmermann', 'Braun', 'Krüger', 'Hofmann', 'Hartmann', 'Lange', 'Schmitt', 'Werner', 'Schmitz', 'Krause', 'Meier', 'Lehmann', 'Schmid', 'Schulze', 'Maier', 'Köhler', 'Herrmann', 'König', 'Walter', 'Mayer', 'Huber', 'Kaiser', 'Fuchs', 'Peters', 'Lang', 'Scholz', 'Möller', 'Weiß', 'Jung', 'Hahn', 'Schubert', 'Vogel', 'Friedrich', 'Keller', 'Günther', 'Frank', 'Berger', 'Winkler', 'Roth', 'Beck', 'Lorenz'];

    private const array NICKNAMES = ['Bacchus', 'Cato', 'Diogenes', 'Ikarus', 'Kater', 'Kolumbus', 'Merlin', 'Nestor', 'Odysseus', 'Perkeo', 'Sokrates', 'Tacitus', 'Uhu', 'Wotan', 'Zeus'];

    private const array ROOT_FOLDERS = ['Fotos', 'Protokolle', 'Semesterprogramme', 'Vorstand', 'Kasse', 'Hausverwaltung', 'Archiv', 'Chronik', 'Satzung', 'Rundbriefe', 'Veranstaltungen', 'Kneipe', 'Stiftungsfest', 'Altherrenschaft', 'Aktivitas', 'Presse', 'Verträge', 'Versicherungen', 'Mitgliederlisten', 'Vorlagen'];

    /** Extension => media type of the documents. */
    private const array FORMATS = ['pdf' => 'application/pdf', 'docx' => 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'xlsx' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'jpg' => 'image/jpeg'];

    private const array NODE_COLUMNS = ['id', 'parent_id', 'kind', 'name', 'name_key', 'media_type', 'size', 'created_by', 'created_at', 'updated_by', 'updated_at'];

    private const int BATCH = 500;

    private const string NOW = '2026-12-01 12:00:00';

    private function __construct() {}

    /**
     * Seeds the installation's database and file storage. The files are
     * created and changed by the given account.
     */
    public static function seed(Connection $connection, string $fileDirectory, string $userId): BenchmarkData
    {
        $connection->beginTransaction();
        $statuses = self::seedStatuses($connection);
        $members = self::seedMembers($connection, $statuses);
        $semesters = self::seedSemesters($connection);
        self::seedAssignments($connection, $semesters, $members);
        [$largestFolder, $yearFolder] = self::seedFiles($connection, $fileDirectory, $userId);
        $connection->commit();

        // The member in the middle held Chargen and Ämter in several semesters.
        return new BenchmarkData($members[intdiv(self::MEMBERS, 2)], $semesters[self::SEMESTERS - 1], $largestFolder, $yearFolder);
    }

    /**
     * @return list<string> the IDs of the statuses, in their order
     */
    private static function seedStatuses(Connection $connection): array
    {
        $rows = [];
        foreach (self::STATUSES as $index => $name) {
            $rows[] = [self::id(1, $index), $name, $index];
        }
        self::insert($connection, 'members_status', ['id', 'display_name', 'sort_order'], $rows);

        return array_column($rows, 0);
    }

    /**
     * Four members join per year, so the oldest were born 250 years ago.
     * The older ones have died, some have left.
     *
     * @param list<string> $statuses
     *
     * @return list<string> the IDs of the members, oldest first
     */
    private static function seedMembers(Connection $connection, array $statuses): array
    {
        $members = [];
        $history = [];
        for ($index = 0; $index < self::MEMBERS; ++$index) {
            $id = self::id(2, $index);
            $born = self::FIRST_YEAR - 20 + intdiv($index, 4);
            $joined = $born + 19;
            $firstName = self::FIRST_NAMES[$index % count(self::FIRST_NAMES)];
            $lastName = self::LAST_NAMES[intdiv($index, count(self::FIRST_NAMES)) % count(self::LAST_NAMES)];
            $members[] = [
                $id,
                $firstName,
                $lastName,
                0 === $index % 3 ? null : self::NICKNAMES[$index % count(self::NICKNAMES)],
                sprintf('%04d-%02d-%02d', $born, 1 + $index % 12, 1 + $index % 28),
                $born < 1945 ? sprintf('%04d-06-30', $born + 70) : null,
                0 === $index % 20 && $born >= 1945 ? sprintf('%04d-12-31', $joined + 3) : null,
                $born >= 1945 ? sprintf('%s.%s.%d@verein.example', mb_strtolower($firstName), mb_strtolower($lastName), $index) : null,
                self::NOW,
            ];
            $status = match (true) {
                $joined >= 2025 => $statuses[0],
                $joined >= 2022 => $statuses[1],
                $joined >= 2020 => $statuses[2],
                default => $statuses[3],
            };
            $history[] = [self::id(3, $index), $id, $status, sprintf('%04d-10-15', $joined)];
        }
        self::insert($connection, 'members_member', ['id', 'first_name', 'last_name', 'nickname', 'birth_date', 'died_at', 'left_at', 'email', 'created_at'], $members);
        self::insert($connection, 'members_member_status', ['id', 'member_id', 'status_id', 'since'], $history);

        return array_column($members, 0);
    }

    /**
     * A summer semester from April and a winter semester from October of
     * every year, the newest one running now.
     *
     * @return list<string> the IDs of the semesters, oldest first
     */
    private static function seedSemesters(Connection $connection): array
    {
        $rows = [];
        for ($index = 0; $index < self::SEMESTERS; ++$index) {
            $year = self::FIRST_YEAR + intdiv($index, 2);
            $rows[] = 0 === $index % 2
                ? [self::id(4, $index), sprintf('SS %d', $year), sprintf('%04d-04-01', $year)]
                : [self::id(4, $index), sprintf('WS %d/%02d', $year, ($year + 1) % 100), sprintf('%04d-10-01', $year)];
        }
        self::insert($connection, 'semesters_semester', ['id', 'display_name', 'starts_on'], $rows);

        return array_column($rows, 0);
    }

    /**
     * Every semester has its Chargen and Ämter, held by members who were
     * active then; now and then a Charge was discharged.
     *
     * @param list<string> $semesters
     * @param list<string> $members
     */
    private static function seedAssignments(Connection $connection, array $semesters, array $members): void
    {
        $positions = [];
        $order = 0;
        foreach (self::CHARGEN as $abbreviation => $name) {
            $positions[] = [self::id(5, $order), $name, $order++, $abbreviation, 1];
        }
        foreach (self::AEMTER as $name) {
            $positions[] = [self::id(5, $order), $name, $order++, null, 0];
        }
        self::insert($connection, 'semesters_position', ['id', 'display_name', 'sort_order', 'abbreviation', 'is_charge'], $positions);

        $rows = [];
        for ($index = 0; $index < self::ASSIGNMENTS; ++$index) {
            $semester = $index % self::SEMESTERS;
            $position = intdiv($index, self::SEMESTERS) % count($positions);
            // Two members join per semester and are active for about eight.
            $member = max(0, min(self::MEMBERS - 1, 2 * $semester - ($position * 3) % 16));
            $rows[] = [$semesters[$semester], $positions[$position][0], $members[$member], 1 === $positions[$position][4] && 0 === ($semester + $position) % 23 ? 1 : null];
        }
        self::insert($connection, 'semesters_assignment', ['semester_id', 'position_id', 'member_ref', 'is_discharged'], $rows);
    }

    /**
     * Root folders with one folder per year each. The photos of the
     * newest year fill one large folder; the other files are spread over
     * the remaining year folders.
     *
     * @return array{string, string} the largest folder and a folder with few files
     */
    private static function seedFiles(Connection $connection, string $fileDirectory, string $userId): array
    {
        $bytes = new ShardedFileBytes($fileDirectory, new NullLogger());
        $yearsPerRoot = intdiv(self::FOLDERS, count(self::ROOT_FOLDERS)) - 1;
        $newestYear = self::FIRST_YEAR + intdiv(self::SEMESTERS - 1, 2);
        $roots = [];
        $years = [];
        $nodes = 0;
        foreach (self::ROOT_FOLDERS as $name) {
            $root = self::id(6, $nodes++);
            $roots[] = self::node($root, null, $name, null, null, $userId, self::NOW);
            for ($offset = 0; $offset < $yearsPerRoot; ++$offset) {
                $year = $newestYear - $offset;
                $years[] = ['id' => self::id(6, $nodes++), 'parent' => $root, 'root' => $name, 'year' => $year];
            }
        }
        self::insert($connection, 'files_node', self::NODE_COLUMNS, $roots);
        self::insert($connection, 'files_node', self::NODE_COLUMNS, array_map(
            static fn (array $folder): array => self::node($folder['id'], $folder['parent'], (string) $folder['year'], null, null, $userId, sprintf('%04d-01-01 10:00:00', $folder['year'])),
            $years,
        ));

        // The first year folder is the newest year of the photos.
        $largest = array_shift($years);
        $files = [];
        for ($index = 1; $index <= self::FILES_IN_LARGEST_FOLDER; ++$index) {
            $files[] = self::file($bytes, self::id(7, count($files)), $largest['id'], sprintf('IMG_%04d.jpg', $index), 'jpg', $userId, $largest['year']);
        }
        $remaining = self::FILES_AND_FOLDERS - self::FOLDERS - self::FILES_IN_LARGEST_FOLDER;
        $extensions = array_keys(self::FORMATS);
        foreach ($years as $position => $folder) {
            $count = intdiv($remaining, count($years)) + ($position < $remaining % count($years) ? 1 : 0);
            for ($index = 1; $index <= $count; ++$index) {
                $extension = $extensions[($position + $index) % count($extensions)];
                $files[] = self::file($bytes, self::id(7, count($files)), $folder['id'], sprintf('%s %d Nr. %d.%s', $folder['root'], $folder['year'], $index, $extension), $extension, $userId, $folder['year']);
            }
        }
        self::insert($connection, 'files_node', self::NODE_COLUMNS, $files);

        return [$largest['id'], $years[0]['id']];
    }

    /**
     * A file row whose bytes, its own name, lie in the feature's storage.
     *
     * @return list<null|int|string>
     */
    private static function file(ShardedFileBytes $bytes, string $id, string $folder, string $name, string $extension, string $userId, int $year): array
    {
        $path = $bytes->path($id);
        if (!is_dir(dirname($path))) {
            mkdir(dirname($path), 0o770, true);
        }
        file_put_contents($path, $name);

        return self::node($id, $folder, $name, self::FORMATS[$extension], strlen($name), $userId, sprintf('%04d-06-15 18:00:00', $year));
    }

    /**
     * @return list<null|int|string>
     */
    private static function node(string $id, ?string $parent, string $name, ?string $mediaType, ?int $size, string $userId, string $time): array
    {
        return [$id, $parent, null === $mediaType ? 'directory' : 'file', $name, NodeName::fromStored($name)->key(), $mediaType, $size, $userId, $time, $userId, $time];
    }

    /**
     * A lower-case UUID of version 4 that is unique per kind and index.
     */
    private static function id(int $kind, int $index): string
    {
        return sprintf('00000000-%04x-4000-8000-%012x', $kind, $index);
    }

    /**
     * @param list<string>                     $columns
     * @param list<list<null|bool|int|string>> $rows
     */
    private static function insert(Connection $connection, string $table, array $columns, array $rows): void
    {
        $row = '('.implode(', ', array_fill(0, count($columns), '?')).')';
        foreach (array_chunk($rows, self::BATCH) as $batch) {
            $connection->executeStatement(
                sprintf('INSERT INTO %s (%s) VALUES %s', $table, implode(', ', $columns), implode(', ', array_fill(0, count($batch), $row))),
                array_merge(...$batch),
            );
        }
    }
}

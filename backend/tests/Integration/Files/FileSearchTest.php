<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Files;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Core\TextMatching\PublicApi\MatchKind;
use Kcms\Features\Files\DataAccess\SqlNodeStore;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLock;
use Kcms\Features\Files\Domain\Extensions\PersonNames;
use Kcms\Features\Files\Domain\Internal\FileCriteria;
use Kcms\Features\Files\Domain\Internal\FileSearch;
use Kcms\Features\Files\Domain\Internal\FileSearchHit;
use Kcms\Features\Files\Domain\Internal\FileSearchResult;
use Kcms\Features\Files\Domain\Internal\FilterTerm;
use Kcms\Features\Files\Domain\PublicApi\EntryView;
use Kcms\Features\Files\Domain\PublicApi\FileDateRange;
use Kcms\Features\Files\Domain\PublicApi\FileFilter;
use Kcms\Features\Files\Domain\PublicApi\FileHit;
use Kcms\Features\Files\Domain\PublicApi\FilePage;
use Kcms\Features\Files\Domain\PublicApi\FileQuery;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\FileSortField;
use Kcms\Features\Files\Domain\PublicApi\FilesPermission;
use Kcms\Features\Files\Domain\PublicApi\OnConflict;
use Kcms\Features\Files\Domain\PublicApi\SearchFilesDenied;
use Kcms\Features\Files\Domain\PublicApi\SearchFilesRefused;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Psr\Log\NullLogger;

/**
 * Searching the Dateiablage through its facade against the database
 * (PRD 011, ADR 044): only what the caller may read along the path,
 * words in the name or the folders on the path, the filters, the guess
 * pass, and paging.
 *
 * Every name carries a random token, and other tests may run against
 * the same database: assertions look only at the nodes this test
 * created. The test removes the rows it creates.
 *
 * The tree: Vorstand (Senior write, Bursch read) › Protokolle › Convent
 * Januar.pdf, Entwurf Convent.docx; Vorstand › Kasse (Senior only) ›
 * Haushalt.xlsx; Fuchsmajor (Fux read) › Fuxenprüfung.pdf, Protokolle ›
 * Protokoll Fuxenstunde.pdf. Weber uploads everything; Müller replaces
 * Entwurf Convent.docx.
 *
 * @internal
 *
 * @coversNothing
 */
final class FileSearchTest extends DatabaseTestCase
{
    private const string SENIOR = 'semesters.position:senior';

    private const string BURSCH = 'members.status:bursch';

    private const string FUX = 'members.status:fux';

    private string $storage;

    /** A word no other test uses, in the name of every root. */
    private string $token;

    private string $weber;

    private string $mueller;

    /** @var list<string> */
    private array $created = [];

    /** @var array<string, string> the node ID by name in the tree */
    private array $ids = [];

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->storage = sys_get_temp_dir().'/kcms-file-search-'.bin2hex(random_bytes(4));
        $this->token = 'zq'.substr(str_shuffle(str_repeat('abcdefghijklmnopqrstuvwxyz', 3)), 0, 8);
        $this->weber = 'u-weber-'.bin2hex(random_bytes(4));
        $this->mueller = 'u-mueller-'.bin2hex(random_bytes(4));
        $this->seed();
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement('DELETE FROM files_activity WHERE path LIKE ?', ['%'.$this->token.'%']);
        foreach (array_reverse($this->created) as $id) {
            $connection->executeStatement('DELETE FROM files_node WHERE id = ?', [$id]);
        }
        if (is_dir($this->storage)) {
            $entries = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($this->storage, \FilesystemIterator::SKIP_DOTS), \RecursiveIteratorIterator::CHILD_FIRST);
            foreach ($entries as $entry) {
                self::assertInstanceOf(\SplFileInfo::class, $entry);
                $entry->isDir() ? rmdir($entry->getPathname()) : unlink($entry->getPathname());
            }
            rmdir($this->storage);
        }
        parent::tearDown();
    }

    public function testNothingOutsideTheCallersAccessIsFound(): void
    {
        $bursch = $this->member([self::BURSCH]);

        self::assertSame([], $this->names($bursch->search(new FileQuery(['Haushalt']))), 'Kasse grants Bursch nothing.');
        self::assertSame(
            ['Protokolle', 'Vorstand', 'Convent Januar.pdf', 'Entwurf Convent.docx'],
            $this->names($bursch->search(new FileQuery([$this->token], sort: FileSortField::Name))),
            'Bursch reads Vorstand and Protokolle, but not Kasse or Fuchsmajor.',
        );
        self::assertSame(['Haushalt.xlsx'], $this->names($this->member([self::SENIOR])->search(new FileQuery(['Haushalt']))));
        self::assertSame(
            ['Fuchsmajor', 'Protokolle', 'Fuxenprüfung.pdf', 'Protokoll Fuxenstunde.pdf'],
            $this->names($this->member([self::FUX])->search(new FileQuery([$this->token], sort: FileSortField::Name))),
        );
        self::assertSame([], $this->names($this->member([])->search(new FileQuery([$this->token]))));
        self::assertEquals(new SearchFilesDenied(true), $this->facade(Principal::anonymous())->search(new FileQuery([$this->token])));
    }

    public function testManagersFindEverything(): void
    {
        $page = $this->manager()->search(new FileQuery([$this->token], sort: FileSortField::Name));

        self::assertInstanceOf(FilePage::class, $page);
        self::assertSame(
            ['Fuchsmajor', 'Kasse', 'Protokolle', 'Protokolle', 'Vorstand', 'Convent Januar.pdf', 'Entwurf Convent.docx', 'Fuxenprüfung.pdf', 'Haushalt.xlsx', 'Protokoll Fuxenstunde.pdf'],
            $this->names($page),
        );
        self::assertSame(10, $page->total);
        $haushalt = $this->hit($page, 'Haushalt.xlsx');
        self::assertSame(['file', $this->ids['Kasse'], ['Vorstand '.$this->token, 'Kasse'], 'Domenik Weber'], [$haushalt->kind, $haushalt->directoryId, $haushalt->path, $haushalt->updatedBy]);
        $root = $this->hit($page, 'Vorstand');
        self::assertSame([null, []], [$root->directoryId, $root->path]);
    }

    public function testAFolderFilterKeepsWhatLiesBelowTheFolder(): void
    {
        $manager = $this->manager();
        $vorstand = 'Vorstand '.$this->token;

        self::assertSame(
            ['Kasse', 'Protokolle', 'Convent Januar.pdf', 'Entwurf Convent.docx', 'Haushalt.xlsx'],
            $this->names($manager->search(new FileQuery(folders: [new FileFilter([$vorstand])], sort: FileSortField::Name))),
            'Everything below the folder at any depth, not the folder itself.',
        );
        self::assertSame(
            ['Protokoll Fuxenstunde.pdf'],
            $this->names($manager->search(new FileQuery(folders: [new FileFilter(['Fuchsmajor '.$this->token.'/protokolle'])]))),
        );
        self::assertSame(
            ['Convent Januar.pdf', 'Entwurf Convent.docx', 'Protokoll Fuxenstunde.pdf'],
            $this->names($manager->search(new FileQuery([$this->token], folders: [new FileFilter(['Protokolle'])], sort: FileSortField::Name))),
            'A name picks every folder of that name.',
        );
        self::assertSame(
            ['Fuchsmajor', 'Kasse', 'Protokolle', 'Protokolle', 'Vorstand', 'Fuxenprüfung.pdf', 'Haushalt.xlsx'],
            $this->names($manager->search(new FileQuery([$this->token], folders: [new FileFilter(['Protokolle'], true)], sort: FileSortField::Name))),
        );
        self::assertSame(
            ['Protokolle', 'Convent Januar.pdf', 'Entwurf Convent.docx'],
            $this->names($this->member([self::BURSCH])->search(new FileQuery(folders: [new FileFilter([$vorstand])], sort: FileSortField::Name))),
            'Bursch reads Protokolle below Vorstand, but not Kasse.',
        );
        self::assertSame([], $this->names($manager->search(new FileQuery(folders: [new FileFilter(['Gibt es nicht '.$this->token])]))));
        self::assertSame([], $this->names($this->member([self::BURSCH])->search(new FileQuery(folders: [new FileFilter([$vorstand.'/Kasse'])]))));
    }

    public function testAFolderFilterNamesItsFolderWhenItNamesOne(): void
    {
        $manager = $this->manager();
        $vorstand = 'Vorstand '.$this->token;

        $page = $manager->search(new FileQuery(folders: [new FileFilter([$vorstand])], sort: FileSortField::Name));
        self::assertInstanceOf(FilePage::class, $page);
        $kasse = array_values(array_filter($page->entries, static fn (FileHit $hit): bool => 'Kasse' === $hit->name))[0] ?? null;
        self::assertNotNull($kasse);
        self::assertSame($kasse->directoryId, $page->folderId, 'The folder the hits lie below.');

        $several = $manager->search(new FileQuery([$this->token], folders: [new FileFilter(['Protokolle'])]));
        self::assertInstanceOf(FilePage::class, $several);
        self::assertNull($several->folderId, 'A name of several folders names none.');

        $unreadable = $this->member([self::BURSCH])->search(new FileQuery(folders: [new FileFilter([$vorstand.'/Kasse'])]));
        self::assertInstanceOf(FilePage::class, $unreadable);
        self::assertNull($unreadable->folderId, 'A folder Bursch may not read stays unnamed.');
    }

    public function testPeopleFilterWhoUploadedAndWhoChangedLast(): void
    {
        $manager = $this->manager();
        $token = [$this->token];

        self::assertCount(10, $this->names($manager->search(new FileQuery($token, uploadedBy: [new FileFilter(['Weber'])]))));
        self::assertSame(['Entwurf Convent.docx'], $this->names($manager->search(new FileQuery($token, changedBy: [new FileFilter(['müller'])]))));
        self::assertSame(['Entwurf Convent.docx'], $this->names($manager->search(new FileQuery($token, uploadedBy: [new FileFilter(['Domenik Weber'])], changedBy: [new FileFilter(['Weber'], true)]))));
        self::assertSame([], $this->names($manager->search(new FileQuery($token, uploadedBy: [new FileFilter(['Erika Weber'])]))), 'Every word of the name must match.');
        self::assertSame([], $this->names($manager->search(new FileQuery($token, uploadedBy: [new FileFilter(['Niemand'])]))));
        self::assertCount(10, $this->names($manager->search(new FileQuery($token, uploadedBy: [new FileFilter(['Niemand'], true)]))));
    }

    public function testFormatsKeepFilesWithTheExtension(): void
    {
        $manager = $this->manager();

        self::assertSame(
            ['Convent Januar.pdf', 'Fuxenprüfung.pdf', 'Protokoll Fuxenstunde.pdf'],
            $this->names($manager->search(new FileQuery([$this->token], formats: [new FileFilter(['PDF'])], sort: FileSortField::Name))),
        );
        self::assertSame(
            ['Entwurf Convent.docx', 'Haushalt.xlsx'],
            $this->names($manager->search(new FileQuery([$this->token], formats: [new FileFilter(['.docx', 'xlsx'])], sort: FileSortField::Name))),
        );
        self::assertSame(
            ['Fuchsmajor', 'Kasse', 'Protokolle', 'Protokolle', 'Vorstand', 'Entwurf Convent.docx', 'Haushalt.xlsx'],
            $this->names($manager->search(new FileQuery([$this->token], formats: [new FileFilter(['pdf'], true)], sort: FileSortField::Name))),
        );
    }

    public function testDatesCompareDaysInTheTimeZoneOfTheInstance(): void
    {
        // 23:30 UTC on 9 March is 00:30 on 10 March in Berlin.
        $this->setTimes('Convent Januar.pdf', '2025-03-09 23:30:00', '2026-01-05 12:00:00');
        $this->setTimes('Haushalt.xlsx', '2025-03-09 22:30:00', '2025-03-09 22:30:00');
        $manager = $this->manager();
        $token = [$this->token];

        self::assertSame(['Convent Januar.pdf'], $this->names($manager->search(new FileQuery($token, uploaded: [new FileDateRange('2025-03-10', '2025-03-10')]))));
        self::assertSame(['Haushalt.xlsx'], $this->names($manager->search(new FileQuery($token, uploaded: [new FileDateRange(to: '2025-03-09')]))));
        self::assertSame(
            ['Convent Januar.pdf', 'Haushalt.xlsx'],
            $this->names($manager->search(new FileQuery($token, uploaded: [new FileDateRange('2025-01-01', '2025-12-31')], sort: FileSortField::Name))),
        );
        self::assertSame(['Convent Januar.pdf'], $this->names($manager->search(new FileQuery($token, changed: [new FileDateRange('2026-01-05')], uploaded: [new FileDateRange(to: '2025-12-31')]))));
        self::assertSame(SearchFilesRefused::InvalidDate, $manager->search(new FileQuery($token, changed: [new FileDateRange('2026-02-30')])));
    }

    public function testWordsMatchThroughTheFoldersOnThePath(): void
    {
        $page = $this->manager()->search(new FileQuery(['protokoll'], folders: [new FileFilter(['Vorstand '.$this->token])]));
        self::assertInstanceOf(FilePage::class, $page);

        self::assertSame(['Protokolle', 'Entwurf Convent.docx', 'Convent Januar.pdf'], $this->names($page), 'Newer first among files found through their folder.');
        self::assertSame(MatchKind::AllWordStarts->value, (int) $this->hit($page, 'Protokolle')->score->value());
        self::assertSame([[0, 9]], $this->hit($page, 'Protokolle')->highlights);
        self::assertSame(MatchKind::PathOnly, $this->hit($page, 'Convent Januar.pdf')->score->kind);
        self::assertSame([], $this->hit($page, 'Convent Januar.pdf')->highlights);

        $both = $this->manager()->search(new FileQuery(['Protokolle', 'convent'], folders: [new FileFilter(['Vorstand '.$this->token])]));
        self::assertSame(['Entwurf Convent.docx', 'Convent Januar.pdf'], $this->names($both), 'Newer first among equal matches.');
        self::assertSame(MatchKind::PathOnly, $this->hit($both, 'Convent Januar.pdf')->score->kind);
        self::assertSame([[0, 7]], $this->hit($both, 'Convent Januar.pdf')->highlights, 'The words in the name are highlighted.');
    }

    public function testExcludedWordsRemoveNames(): void
    {
        self::assertSame(
            ['Convent Januar.pdf', 'Protokoll Fuxenstunde.pdf'],
            $this->names($this->manager()->search(new FileQuery([$this->token], excluded: ['Entwurf', 'fuxenpr'], formats: [new FileFilter(['pdf', 'docx'])], sort: FileSortField::Name))),
        );
    }

    public function testGuessesTolerateTyposWhenLittleMatches(): void
    {
        $vorstand = [new FileFilter(['Vorstand '.$this->token])];
        $page = $this->manager()->search(new FileQuery(['Hausholt'], folders: $vorstand));
        self::assertInstanceOf(FilePage::class, $page);

        self::assertSame(['Haushalt.xlsx'], $this->names($page));
        self::assertSame(1, $page->total);
        self::assertSame(MatchKind::Guess, $page->entries[0]->score->kind);
        self::assertSame([[0, 8]], $page->entries[0]->highlights);
        self::assertSame([], $this->names($this->manager()->search(new FileQuery(phrases: ['Hausholt'], folders: $vorstand))), 'Phrases are never guessed.');
        self::assertSame([], $this->names($this->member([self::BURSCH])->search(new FileQuery(['Hausholt']))), 'Guesses stay within what the caller may read.');
    }

    public function testGuessesCoverOnlyTheNewestNames(): void
    {
        $this->setTimes('Haushalt.xlsx', '2020-01-01 10:00:00', '2020-01-01 10:00:00');
        $criteria = new FileCriteria(['Hausholt'], folders: [new FilterTerm(['Vorstand '.$this->token])]);
        $manager = Principal::user(self::user($this->weber), [FilesPermission::Manage->value]);

        $all = new FileSearch(new SqlNodeStore($this->persistence, new NullLogger()), self::personNames($this->weber, $this->mueller), new NullLogger())->search($criteria, $manager, true);
        $newestOnly = new FileSearch(new SqlNodeStore($this->persistence, new NullLogger()), self::personNames($this->weber, $this->mueller), new NullLogger(), 4)->search($criteria, $manager, true);

        self::assertInstanceOf(FileSearchResult::class, $all);
        self::assertSame(['Haushalt.xlsx'], array_map(static fn (FileSearchHit $hit): string => $hit->node->name->value(), $all->hits));
        self::assertInstanceOf(FileSearchResult::class, $newestOnly);
        self::assertSame([0, []], [$newestOnly->total, $newestOnly->hits], 'The four newer nodes below Vorstand fill the cap.');
    }

    public function testPagesShareOneTotal(): void
    {
        $manager = $this->manager();
        $first = $manager->search(new FileQuery([$this->token], sort: FileSortField::Name, offset: 0, limit: 4));
        $second = $manager->search(new FileQuery([$this->token], sort: FileSortField::Name, offset: 4, limit: 4));
        $best = $manager->search(new FileQuery([$this->token], offset: 0, limit: 2));
        $relevance = $manager->search(new FileQuery([$this->token], offset: 8, limit: 4));
        self::assertInstanceOf(FilePage::class, $best);
        self::assertInstanceOf(FilePage::class, $first);
        self::assertInstanceOf(FilePage::class, $second);
        self::assertInstanceOf(FilePage::class, $relevance);

        self::assertSame(['Fuchsmajor', 'Kasse', 'Protokolle', 'Protokolle'], $this->names($first));
        self::assertSame(['Vorstand', 'Convent Januar.pdf', 'Entwurf Convent.docx', 'Fuxenprüfung.pdf'], $this->names($second));
        self::assertSame([10, 10, 10], [$first->total, $second->total, $relevance->total]);
        $roots = $this->names($best);
        sort($roots);
        self::assertSame(['Fuchsmajor', 'Vorstand'], $roots, 'The roots match by name, the rest only through their path.');
        self::assertSame(['Haushalt.xlsx', 'Convent Januar.pdf'], $this->names($relevance), 'The oldest come last.');

        $bySize = $manager->search(new FileQuery([$this->token], formats: [new FileFilter(['pdf', 'xlsx'])], sort: FileSortField::Size, descending: true));
        self::assertSame(['Haushalt.xlsx', 'Fuxenprüfung.pdf', 'Protokoll Fuxenstunde.pdf', 'Convent Januar.pdf'], $this->names($bySize));
        $byChanger = $manager->search(new FileQuery([$this->token], formats: [new FileFilter(['docx', 'xlsx'])], sort: FileSortField::ChangedBy));
        self::assertSame(['Haushalt.xlsx', 'Entwurf Convent.docx'], $this->names($byChanger), 'Domenik Weber before Erika Müller.');
    }

    private function seed(): void
    {
        $weber = $this->facade(Principal::user(self::user($this->weber), [FilesPermission::Manage->value]));
        $vorstand = $this->directory($weber, null, 'Vorstand', 'Vorstand '.$this->token);
        $this->grant($vorstand, [self::SENIOR => 'write', self::BURSCH => 'read']);
        $protokolle = $this->directory($weber, $vorstand, 'Protokolle');
        $kasse = $this->directory($weber, $vorstand, 'Kasse');
        $this->persistence->connection()->executeStatement('DELETE FROM files_grant WHERE directory_id = ? AND group_ref = ?', [$kasse, self::BURSCH]);
        $fuchsmajor = $this->directory($weber, null, 'Fuchsmajor', 'Fuchsmajor '.$this->token);
        $this->grant($fuchsmajor, [self::FUX => 'read']);
        $fuxProtokolle = $this->directory($weber, $fuchsmajor, 'Fux-Protokolle', 'Protokolle');

        $this->file($weber, $protokolle, 'Convent Januar.pdf', 100, '2026-01-10 10:00:00');
        $this->file($weber, $protokolle, 'Entwurf Convent.docx', 200, '2026-01-11 10:00:00');
        $this->file($weber, $kasse, 'Haushalt.xlsx', 5000, '2026-01-12 10:00:00');
        $this->file($weber, $fuchsmajor, 'Fuxenprüfung.pdf', 400, '2026-01-13 10:00:00');
        $this->file($weber, $fuxProtokolle, 'Protokoll Fuxenstunde.pdf', 300, '2026-01-14 10:00:00');

        $mueller = $this->facade(Principal::user(self::user($this->mueller), [FilesPermission::Manage->value]));
        $replaced = $mueller->upload($protokolle, 'Entwurf Convent.docx', $this->temporary(200), OnConflict::Replace);
        self::assertInstanceOf(EntryView::class, $replaced);
        $this->setTimes('Entwurf Convent.docx', '2026-01-11 10:00:00', '2026-01-15 10:00:00');
    }

    private function directory(FilesFacade $facade, ?string $parent, string $label, ?string $name = null): string
    {
        $directory = $facade->createDirectory($parent, $name ?? $label);
        self::assertInstanceOf(EntryView::class, $directory);
        $this->created[] = $directory->id;
        $this->ids[$label] = $directory->id;

        return $directory->id;
    }

    private function file(FilesFacade $facade, string $directory, string $name, int $size, string $time): void
    {
        $file = $facade->upload($directory, $name, $this->temporary($size), OnConflict::Ask);
        self::assertInstanceOf(EntryView::class, $file);
        $this->created[] = $file->id;
        $this->ids[$name] = $file->id;
        $this->setTimes($name, $time, $time);
    }

    /**
     * @param array<string, string> $grants the level by group reference
     */
    private function grant(string $directory, array $grants): void
    {
        foreach ($grants as $group => $level) {
            $this->persistence->connection()->executeStatement('INSERT INTO files_grant (directory_id, group_ref, level) VALUES (?, ?, ?)', [$directory, $group, $level]);
        }
    }

    private function setTimes(string $name, string $createdAt, string $updatedAt): void
    {
        $this->persistence->connection()->executeStatement('UPDATE files_node SET created_at = ?, updated_at = ? WHERE id = ?', [$createdAt, $updatedAt, $this->ids[$name]]);
    }

    private function temporary(int $size): string
    {
        $path = (string) tempnam(sys_get_temp_dir(), 'kcms-upload-');
        file_put_contents($path, str_repeat('a', $size));

        return $path;
    }

    /**
     * The names of the hits this test created, in the order found, the
     * roots without the token.
     *
     * @return list<string>
     */
    private function names(mixed $page): array
    {
        self::assertInstanceOf(FilePage::class, $page);
        $labels = array_flip($this->ids);

        return array_values(array_map(
            fn (FileHit $hit): string => str_replace(' '.$this->token, '', $hit->name),
            array_filter($page->entries, static fn (FileHit $hit): bool => isset($labels[$hit->id])),
        ));
    }

    private function hit(mixed $page, string $label): FileHit
    {
        self::assertInstanceOf(FilePage::class, $page);
        foreach ($page->entries as $hit) {
            if ($hit->id === ($this->ids[$label] ?? null)) {
                return $hit;
            }
        }
        self::fail("{$label} was not found.");
    }

    /**
     * @param list<string> $groups
     */
    private function member(array $groups): FilesFacade
    {
        return $this->facade(Principal::user(self::user('u-member-'.$this->token), [], $groups));
    }

    private function manager(): FilesFacade
    {
        return $this->facade(Principal::user(self::user($this->weber), [FilesPermission::Manage->value]));
    }

    private function facade(Principal $principal): FilesFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate($principal);
        $lock = new readonly class implements MaintenanceLock {
            public function isLocked(): bool
            {
                return false;
            }
        };

        return new FilesFacade($this->persistence, new SystemClock(), $security, new NullLogger(), $this->storage, self::personNames($this->weber, $this->mueller), $lock, new FilesTestGroups());
    }

    private static function personNames(string $weber, string $mueller): PersonNames
    {
        return new readonly class($weber, $mueller) implements PersonNames {
            public function __construct(private string $weber, private string $mueller) {}

            public function namesOf(array $userRefs): array
            {
                $known = [$this->weber => 'Domenik Weber', $this->mueller => 'Erika Müller'];

                return array_combine($userRefs, array_map(static fn (string $ref): string => $known[$ref] ?? 'Unbekannt', $userRefs));
            }
        };
    }

    private static function user(string $value): UserReference
    {
        $user = UserReference::parse($value);
        self::assertInstanceOf(UserReference::class, $user);

        return $user;
    }
}

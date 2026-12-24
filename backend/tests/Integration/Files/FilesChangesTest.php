<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Files;

use Kcms\App\Workflows\FilesStatusDeletion;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Scheduler\PublicApi\JobResult;
use Kcms\Core\Scheduler\PublicApi\TimeBudget;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLock;
use Kcms\Features\Files\Domain\Extensions\PersonNames;
use Kcms\Features\Files\Domain\PublicApi\ActivityDenied;
use Kcms\Features\Files\Domain\PublicApi\ActivityPageView;
use Kcms\Features\Files\Domain\PublicApi\ActivityRefused;
use Kcms\Features\Files\Domain\PublicApi\DeleteDenied;
use Kcms\Features\Files\Domain\PublicApi\DeletePreviewView;
use Kcms\Features\Files\Domain\PublicApi\DeleteRefused;
use Kcms\Features\Files\Domain\PublicApi\EntryView;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\FilesOrphanSweepJob;
use Kcms\Features\Files\Domain\PublicApi\FilesPermission;
use Kcms\Features\Files\Domain\PublicApi\FilesSettingsView;
use Kcms\Features\Files\Domain\PublicApi\GrantChange;
use Kcms\Features\Files\Domain\PublicApi\GrantLevel;
use Kcms\Features\Files\Domain\PublicApi\GroupOptionView;
use Kcms\Features\Files\Domain\PublicApi\ListingView;
use Kcms\Features\Files\Domain\PublicApi\MoveDenied;
use Kcms\Features\Files\Domain\PublicApi\MovePreviewView;
use Kcms\Features\Files\Domain\PublicApi\MoveRefused;
use Kcms\Features\Files\Domain\PublicApi\OnConflict;
use Kcms\Features\Files\Domain\PublicApi\PreviewMoveRefused;
use Kcms\Features\Files\Domain\PublicApi\RenameDenied;
use Kcms\Features\Files\Domain\PublicApi\RenameRefused;
use Kcms\Features\Files\Domain\PublicApi\SaveSettingsDenied;
use Kcms\Features\Files\Domain\PublicApi\SaveSettingsRefused;
use Kcms\Features\Files\Domain\PublicApi\UsageView;
use Kcms\Features\Members\Domain\Extensions\StatusDeletedFailure;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Psr\Log\NullLogger;

/**
 * Renaming, moving, and deleting in the Dateiablage, and the work of
 * files.manage: the activity log, usage, settings, the orphan sweep,
 * and the grants of a deleted status (PRD 009, ADR 040). The test
 * removes the rows and files it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class FilesChangesTest extends DatabaseTestCase
{
    private const string SENIOR = 'semesters.position:senior';

    private const string BIERWART = 'semesters.position:bierwart';

    private const string BURSCH = 'members.status:bursch';

    private const string FUX = 'members.status:fux';

    private string $storage;

    private string $suffix;

    /** @var list<string> */
    private array $created = [];

    private ?int $retention = null;

    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $this->storage = sys_get_temp_dir().'/kcms-files-'.bin2hex(random_bytes(4));
        $this->suffix = ' '.bin2hex(random_bytes(4));
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        if (null !== $this->retention) {
            $connection->executeStatement('UPDATE files_settings SET activity_retention_months = ? WHERE id = 1', [$this->retention]);
        }
        // Moves change the parents, so delete whatever has no children left until all are gone.
        $left = $this->created;
        while ([] !== $left) {
            $before = count($left);
            foreach ($left as $index => $id) {
                if (0 === self::number($connection->fetchOne('SELECT COUNT(*) FROM files_node WHERE parent_id = ?', [$id]))) {
                    $connection->executeStatement('DELETE FROM files_node WHERE id = ?', [$id]);
                    unset($left[$index]);
                }
            }
            if (count($left) === $before) {
                break;
            }
        }
        $connection->executeStatement('DELETE FROM files_activity WHERE path LIKE ?', ['%'.$this->suffix.'%']);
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

    public function testRenameNeedsWriteOnTheParent(): void
    {
        $root = $this->root('Kasse', [self::SENIOR => GrantLevel::Write, self::BURSCH => GrantLevel::Read]);
        $senior = $this->member('u-2', [self::SENIOR]);
        $bursch = $this->member('u-3', [self::BURSCH]);
        $belege = $this->directory($senior, $root, 'Belege');
        $file = $this->upload($senior, $belege, 'Rechnung.pdf', "%PDF-1.7\n");
        $this->upload($senior, $belege, 'Quittung.pdf', "%PDF-1.7\n");

        $renamed = $senior->rename($file, 'Rechnung 2026.pdf');
        self::assertInstanceOf(EntryView::class, $renamed);
        self::assertSame('Rechnung 2026.pdf', $renamed->name);
        self::assertSame(RenameRefused::NameTaken, $senior->rename($file, 'QUITTUNG.pdf'), 'Names are unique without regard to case.');
        self::assertSame(RenameRefused::InvalidName, $senior->rename($file, 'a/b.pdf'));
        self::assertInstanceOf(EntryView::class, $senior->rename($file, 'rechnung 2026.pdf'), 'A change of case only is a rename of the same node.');

        $denied = $bursch->rename($file, 'Mein.pdf');
        self::assertInstanceOf(RenameDenied::class, $denied, 'A reader may not rename.');
        self::assertFalse($denied->principalIsAnonymous);
        self::assertInstanceOf(EntryView::class, $senior->rename($belege, 'Belege 2026'), 'A directory needs write on its parent.');
        self::assertInstanceOf(RenameDenied::class, $senior->rename($root, 'Kasse neu'), 'A root needs files.manage.');
        self::assertInstanceOf(EntryView::class, $this->manager()->rename($root, 'Kasse neu'.$this->suffix));
        self::assertSame(RenameRefused::UnknownEntry, $this->member('u-4', [self::FUX])->rename($file, 'X.pdf'), 'What one cannot read is missing.');
        self::assertSame(['grants'], array_column($this->activity(), 'action'), 'Renames are not logged, only the grants of the root.');
    }

    public function testPreviewMoveReportsWhoGainsAndLosesRead(): void
    {
        $senior = $this->root('senior', [self::SENIOR => GrantLevel::Write, self::BURSCH => GrantLevel::Read, self::FUX => GrantLevel::Read]);
        $manager = $this->manager();
        $public = $this->directory($manager, $senior, 'public');
        $intern = $this->directory($manager, $senior, 'intern');
        self::assertIsList($manager->setGrants($intern, [new GrantChange(self::SENIOR, GrantLevel::Write), new GrantChange(self::BIERWART, GrantLevel::Read)]));
        $writer = $this->member('u-2', [self::SENIOR]);
        $file = $this->upload($writer, $public, 'Ablauf.txt', 'Ablauf');
        $this->upload($writer, $intern, 'ablauf.TXT', 'alt');
        $notes = $this->directory($writer, $public, 'Notizen');

        $preview = $writer->previewMove([$file, $notes], $intern);
        self::assertInstanceOf(MovePreviewView::class, $preview);
        self::assertSame([], self::names($preview->gains), 'The Bierwart reads intern, but not /senior.');
        self::assertSame(['Bursch', 'Fux'], self::names($preview->loses));
        self::assertSame(['Ablauf.txt'], $preview->conflicts);

        self::assertSame(PreviewMoveRefused::MoveIntoOwnSubtree, $writer->previewMove([$public], $notes));
        self::assertSame(PreviewMoveRefused::MoveIntoOwnSubtree, $writer->previewMove([$public], $public));
    }

    public function testMoveHandlesConflictsAndLogsEachItem(): void
    {
        $root = $this->root('Fuxmajor', [self::SENIOR => GrantLevel::Write, self::BURSCH => GrantLevel::Read]);
        $other = $this->root('Archiv', [self::SENIOR => GrantLevel::Write]);
        $senior = $this->member('u-2', [self::SENIOR]);
        $source = $this->directory($senior, $root, 'Neu');
        $a = $this->upload($senior, $source, 'Plan.txt', 'neu');
        $b = $this->upload($senior, $source, 'Liste.txt', 'neu');
        $old = $this->upload($senior, $other, 'Plan.txt', 'alt');
        $sub = $this->directory($senior, $source, 'Liste.txt (2)');

        self::assertSame(MoveRefused::NameTaken, $senior->move([$a, $b], $other, OnConflict::Ask), 'Ask refuses the whole move.');
        $listing = $senior->list($source);
        self::assertInstanceOf(ListingView::class, $listing);
        self::assertCount(3, $listing->entries, 'Nothing moved.');

        $locked = $this->member('u-2', [self::SENIOR], true);
        self::assertSame(MoveRefused::MaintenanceInProgress, $locked->move([$a], $other, OnConflict::Replace), 'Replacing waits for a backup.');
        $kept = $locked->move([$a], $other, OnConflict::KeepBoth);
        self::assertIsList($kept, 'Keeping both replaces nothing, so a backup does not stop it.');
        self::assertSame(['Plan (2).txt'], array_map(static fn (EntryView $entry): string => $entry->name, $kept));

        $replaced = $senior->move([$b], $other, OnConflict::Replace);
        self::assertIsList($replaced);
        $c = $this->upload($senior, $source, 'Plan.txt', 'neuer');
        $over = $senior->move([$c], $other, OnConflict::Replace);
        self::assertIsList($over);
        self::assertSame(['Plan.txt'], array_map(static fn (EntryView $entry): string => $entry->name, $over));
        self::assertFalse(is_file($this->bytesOf($old)), 'The replaced file and its bytes are gone.');
        self::assertIsList($senior->move([$sub], $root, OnConflict::Replace), 'A directory moves up into the root.');

        self::assertInstanceOf(MoveDenied::class, $this->member('u-3', [self::BURSCH])->move([$sub], $root, OnConflict::Ask), 'A reader may not move.');
        self::assertSame(MoveRefused::MoveIntoOwnSubtree, $this->manager()->move([$root], $sub, OnConflict::Ask));

        $moves = array_values(array_filter($this->activity(), static fn (array $row): bool => 'move' === $row['action']));
        self::assertCount(4, $moves, 'One entry per moved item.');
        $kept = array_values(array_filter($moves, static fn (array $row): bool => str_contains(self::text($row['detail']), 'Plan (2).txt')));
        self::assertCount(1, $kept);
        self::assertStringEndsWith('/Neu/Plan.txt', self::text($kept[0]['path']));
    }

    public function testDeleteRemovesSubtreesDeepestFirst(): void
    {
        $root = $this->root('Vorstand', [self::SENIOR => GrantLevel::Write, self::BURSCH => GrantLevel::Read]);
        $senior = $this->member('u-2', [self::SENIOR]);
        $protokolle = $this->directory($senior, $root, 'Protokolle');
        $level = $protokolle;
        $files = [];
        // Deeper than the 15 levels an InnoDB cascade would stop at.
        for ($depth = 1; $depth <= 17; ++$depth) {
            $level = $this->directory($senior, $level, 'Ebene '.$depth);
        }
        $files[] = $this->upload($senior, $level, 'Tief.txt', 'tief');
        $files[] = $this->upload($senior, $protokolle, 'Convent.pdf', "%PDF-1.7\n");
        $single = $this->upload($senior, $root, 'Satzung.pdf', "%PDF-1.7\n");

        $preview = $senior->previewDelete([$protokolle, $single, $level]);
        self::assertInstanceOf(DeletePreviewView::class, $preview);
        self::assertSame([3, 18], [$preview->files, $preview->directories], 'Nested selections count once.');
        self::assertInstanceOf(DeleteDenied::class, $this->member('u-3', [self::BURSCH])->delete([$single]));
        self::assertSame(DeleteRefused::MaintenanceInProgress, $this->member('u-2', [self::SENIOR], true)->delete([$single]));

        self::assertSame(21, $senior->delete([$protokolle, $single]));
        self::assertSame(0, self::number($this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM files_node WHERE parent_id = ?', [$root])));
        foreach ([...$files, $single] as $file) {
            self::assertFalse(is_file($this->bytesOf($file)));
        }
        $deletes = array_map(static fn (array $row): array => [self::text($row['path']), json_decode(self::text($row['detail']), true)], array_values(array_filter($this->activity(), static fn (array $row): bool => 'delete' === $row['action'])));
        self::assertCount(2, $deletes);
        $byPath = array_column(array_map(static fn (array $delete): array => [substr($delete[0], strrpos($delete[0], '/') + 1), $delete[1]], $deletes), 1, 0);
        self::assertIsArray($byPath['Protokolle']);
        self::assertSame([2, 18], [$byPath['Protokolle']['files'], $byPath['Protokolle']['directories']]);
        self::assertSame(DeleteRefused::UnknownEntry, $senior->delete([$single]));
    }

    public function testManagersPageThroughTheActivityLog(): void
    {
        $manager = $this->manager();
        $root = $this->root('Log', [self::SENIOR => GrantLevel::Write]);
        $ids = [];
        for ($i = 1; $i <= 52; ++$i) {
            $ids[] = $this->upload($manager, $root, "Datei {$i}.txt", 'x');
        }
        self::assertSame(52, $manager->delete($ids));
        self::assertIsList($manager->setGrants($root, [new GrantChange(self::SENIOR, GrantLevel::Read), new GrantChange(self::BURSCH, GrantLevel::Read)]));

        $first = $manager->activity(null);
        self::assertInstanceOf(ActivityPageView::class, $first);
        self::assertCount(50, $first->entries);
        self::assertNotNull($first->nextCursor);
        $rest = [];
        $cursor = $first->nextCursor;
        while (null !== $cursor) {
            $page = $manager->activity($cursor);
            self::assertInstanceOf(ActivityPageView::class, $page);
            $rest = [...$rest, ...$page->entries];
            $cursor = $page->nextCursor;
        }
        $ours = array_filter([...$first->entries, ...$rest], fn ($entry): bool => str_contains($entry->path, $this->suffix));
        self::assertCount(54, $ours, '52 deletions, two grant changes, each once.');
        $changes = array_values(array_filter($ours, static fn ($entry): bool => 'grants' === $entry->action && 2 === count($entry->detail->groups)));
        self::assertCount(1, $changes);
        self::assertSame('Anna Admin', $changes[0]->person);
        self::assertSame([['Senior', 'write', 'read'], ['Bursch', null, 'read']], array_map(static fn ($change): array => [$change->name, $change->before, $change->after], $changes[0]->detail->groups));
        $times = array_map(static fn ($entry): int => $entry->occurredAt->getTimestamp(), [...$first->entries, ...$rest]);
        $sorted = $times;
        rsort($sorted);
        self::assertSame($sorted, $times, 'Newest first.');
        self::assertSame(ActivityRefused::InvalidCursor, $manager->activity('nonsense'));
        self::assertInstanceOf(ActivityDenied::class, $this->member('u-2', [self::SENIOR])->activity(null));
    }

    public function testUsageAndSettingsNeedFilesManage(): void
    {
        $manager = $this->manager();
        $root = $this->root('Groß', []);
        $sub = $this->directory($manager, $root, 'Unter');
        $this->upload($manager, $root, 'a.txt', '12345');
        $this->upload($manager, $sub, 'b.txt', '1234567');

        $usage = $manager->usage();
        self::assertInstanceOf(UsageView::class, $usage);
        $ours = array_values(array_filter($usage->roots, static fn ($entry): bool => $entry->id === $root));
        self::assertSame(12, $ours[0]->size ?? null);
        self::assertNotNull($usage->freeBytes);

        $settings = $manager->settings();
        self::assertInstanceOf(FilesSettingsView::class, $settings);
        $this->retention = $settings->activityRetentionMonths;
        self::assertSame(SaveSettingsRefused::RetentionOutOfRange, $manager->saveSettings(0));
        self::assertSame(SaveSettingsRefused::RetentionOutOfRange, $manager->saveSettings(121));
        self::assertNull($manager->saveSettings(120));
        $saved = $manager->settings();
        self::assertInstanceOf(FilesSettingsView::class, $saved);
        self::assertSame(120, $saved->activityRetentionMonths);
        self::assertInstanceOf(SaveSettingsDenied::class, $this->member('u-2', [self::SENIOR])->saveSettings(12));
    }

    public function testSweepDeletesOldBytesWithoutANode(): void
    {
        $manager = $this->manager();
        $root = $this->root('Sweep', []);
        $kept = $this->upload($manager, $root, 'Bleibt.txt', 'bleibt');
        $old = '0aaaaaaa-0000-4000-8000-000000000001';
        $fresh = '0aaaaaaa-0000-4000-8000-000000000002';
        foreach ([$old, $fresh] as $id) {
            $path = $this->bytesOf($id);
            @mkdir(dirname($path), 0o770, true);
            file_put_contents($path, 'verwaist');
        }
        touch($this->bytesOf($old), time() - 2 * 86400);
        touch($this->bytesOf($kept), time() - 2 * 86400);

        $jobs = $manager->jobs();
        self::assertCount(1, $jobs);
        self::assertSame(FilesOrphanSweepJob::ID, $jobs[0]->id());
        self::assertSame(JobResult::Done, $jobs[0]->run(TimeBudget::of(new SystemClock(), 30.0)));
        self::assertFalse(is_file($this->bytesOf($old)), 'Old bytes without a node are swept.');
        self::assertTrue(is_file($this->bytesOf($fresh)), 'Bytes younger than a day may belong to an upload in progress.');
        self::assertTrue(is_file($this->bytesOf($kept)), 'Bytes with a node stay.');
    }

    public function testStatusDeletionRevokesItsGrantsInTheOpenTransaction(): void
    {
        $root = $this->root('Bursch', [self::SENIOR => GrantLevel::Write, self::BURSCH => GrantLevel::Read]);
        $count = fn (): int => self::number($this->persistence->connection()->fetchOne('SELECT COUNT(*) FROM files_grant WHERE directory_id = ? AND group_ref = ?', [$root, self::BURSCH]));

        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(self::user('u-5'), [MembersPermission::AllManage->value]));
        $listener = new FilesStatusDeletion($this->facade($security, false), $security);
        $connection = $this->persistence->connection();
        $connection->beginTransaction();
        self::assertNull($listener->statusDeleted('bursch'));
        self::assertSame(0, $count());
        $connection->rollBack();
        self::assertSame(1, $count(), 'A rolled back status deletion keeps the grants.');

        $connection->beginTransaction();
        self::assertNull($listener->statusDeleted('bursch'));
        $connection->commit();
        self::assertSame(0, $count());
        self::assertSame(['revoke'], array_column(array_filter($this->activity(), static fn (array $row): bool => 'revoke' === $row['action']), 'action'));

        $member = new Security(new NullLogger());
        $member->authenticate(Principal::user(self::user('u-2'), []));
        self::assertSame(StatusDeletedFailure::Denied, new FilesStatusDeletion($this->facade($member, false), $member)->statusDeleted('fux'), 'Without members.all.manage nothing is lent.');
    }

    /**
     * @param array<string, GrantLevel> $grants
     */
    private function root(string $name, array $grants): string
    {
        $root = $this->manager()->createDirectory(null, $name.$this->suffix);
        self::assertInstanceOf(EntryView::class, $root);
        $this->created[] = $root->id;
        $changes = [];
        foreach ($grants as $group => $level) {
            $changes[] = new GrantChange($group, $level);
        }
        if ([] !== $changes) {
            self::assertIsList($this->manager()->setGrants($root->id, $changes));
        }

        return $root->id;
    }

    private function directory(FilesFacade $facade, string $parentId, string $name): string
    {
        $directory = $facade->createDirectory($parentId, $name);
        self::assertInstanceOf(EntryView::class, $directory);
        $this->created[] = $directory->id;

        return $directory->id;
    }

    private function upload(FilesFacade $facade, string $directoryId, string $name, string $bytes): string
    {
        $path = (string) tempnam(sys_get_temp_dir(), 'kcms-upload-');
        file_put_contents($path, $bytes);
        $file = $facade->upload($directoryId, $name, $path, OnConflict::Ask);
        self::assertInstanceOf(EntryView::class, $file);
        $this->created[] = $file->id;

        return $file->id;
    }

    private function bytesOf(string $id): string
    {
        return sprintf('%s/%s/%s/%s', $this->storage, substr($id, 0, 2), substr($id, 2, 2), $id);
    }

    /**
     * The activity entries of this test, oldest first.
     *
     * @return list<array<string, mixed>>
     */
    private function activity(): array
    {
        return $this->persistence->connection()->fetchAllAssociative(
            'SELECT action, path, detail FROM files_activity WHERE path LIKE ? ORDER BY occurred_at, path',
            ['%'.$this->suffix.'%'],
        );
    }

    /**
     * @param list<GroupOptionView> $groups
     *
     * @return list<string>
     */
    private static function names(array $groups): array
    {
        return array_map(static fn (GroupOptionView $group): string => $group->name, $groups);
    }

    private static function number(mixed $value): int
    {
        self::assertIsNumeric($value);

        return (int) $value;
    }

    private static function text(mixed $value): string
    {
        self::assertIsString($value);

        return $value;
    }

    private function manager(): FilesFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(self::user('u-1'), [FilesPermission::Manage->value]));

        return $this->facade($security, false);
    }

    /**
     * @param list<string> $groups
     */
    private function member(string $user, array $groups, bool $locked = false): FilesFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(self::user($user), [], $groups));

        return $this->facade($security, $locked);
    }

    private function facade(Security $security, bool $locked): FilesFacade
    {
        $names = new class implements PersonNames {
            public function namesOf(array $userRefs): array
            {
                $known = ['u-1' => 'Anna Admin', 'u-2' => 'Senior Person', 'u-3' => 'Bursch Person'];

                return array_combine($userRefs, array_map(static fn (string $ref): string => $known[$ref] ?? 'Unbekannt', $userRefs));
            }
        };
        $lock = new readonly class($locked) implements MaintenanceLock {
            public function __construct(private bool $locked) {}

            public function isLocked(): bool
            {
                return $this->locked;
            }
        };

        return new FilesFacade($this->persistence, new SystemClock(), $security, new NullLogger(), $this->storage, $names, $lock, new FilesTestGroups());
    }

    private static function user(string $value): UserReference
    {
        $user = UserReference::parse($value);
        self::assertInstanceOf(UserReference::class, $user);

        return $user;
    }
}

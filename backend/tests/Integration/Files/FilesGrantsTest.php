<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Files;

use Kcms\App\Workflows\FilesMaintenanceLock;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Security\PublicApi\GrantedObject;
use Kcms\Core\Security\PublicApi\GrantsOfFailure;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\RevokeAllFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Files\Domain\Extensions\PersonNames;
use Kcms\Features\Files\Domain\PublicApi\DirectoryInfoDenied;
use Kcms\Features\Files\Domain\PublicApi\DirectoryInfoRefused;
use Kcms\Features\Files\Domain\PublicApi\DirectoryInfoView;
use Kcms\Features\Files\Domain\PublicApi\EntryView;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\FilesPermission;
use Kcms\Features\Files\Domain\PublicApi\GrantChange;
use Kcms\Features\Files\Domain\PublicApi\GrantLevel;
use Kcms\Features\Files\Domain\PublicApi\GrantView;
use Kcms\Features\Files\Domain\PublicApi\GroupOptionView;
use Kcms\Features\Files\Domain\PublicApi\ListingView;
use Kcms\Features\Files\Domain\PublicApi\ListRefused;
use Kcms\Features\Files\Domain\PublicApi\OnConflict;
use Kcms\Features\Files\Domain\PublicApi\SearchGroupsDenied;
use Kcms\Features\Files\Domain\PublicApi\SetGrantsDenied;
use Kcms\Features\Files\Domain\PublicApi\SetGrantsRefused;
use Kcms\Features\Files\Domain\PublicApi\UploadDenied;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Psr\Log\NullLogger;

/**
 * The grants of the Dateiablage through its facade against the database
 * (PRD 009, ADR 040): who sees them, who changes them, the activity log
 * of their changes, and their removal when a group is deleted. The test
 * removes the rows and files it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class FilesGrantsTest extends DatabaseTestCase
{
    private const string SENIOR = 'semesters.position:senior';

    private const string BIERWART = 'semesters.position:bierwart';

    private const string KASSENWART = 'semesters.position:kassenwart';

    private const string BURSCH = 'members.status:bursch';

    private const string GONE = 'members.status:gone';

    private string $storage;

    private string $suffix;

    /** @var list<string> */
    private array $created = [];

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
        foreach (array_reverse($this->created) as $id) {
            $connection->executeStatement('DELETE FROM files_node WHERE id = ?', [$id]);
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

    public function testReadersSeeGrantsAndEditorsAlsoStaleOnes(): void
    {
        $root = $this->root('Vorstand', [self::SENIOR => GrantLevel::Write, self::BURSCH => GrantLevel::Read]);
        $this->staleGrant($root);
        $senior = $this->member('u-2', [self::SENIOR]);
        $bursch = $this->member('u-3', [self::BURSCH]);
        $protokolle = $this->directory($senior, $root, 'Protokolle');
        $this->upload($senior, $protokolle, 'Convent.pdf', "%PDF-1.7\n");
        $this->upload($senior, $protokolle, 'Notiz.txt', 'Hallo');
        $intern = $this->directory($senior, $protokolle, 'Intern');
        self::assertIsList($senior->setGrants($intern, [new GrantChange(self::SENIOR, GrantLevel::Write)]));

        $read = $bursch->directoryInfo($protokolle);
        self::assertInstanceOf(DirectoryInfoView::class, $read);
        self::assertSame([['Bursch', 'Status', 'read'], ['Senior', 'Funktion', 'write']], self::grants($read->grants), 'The stale grant copied from the root is hidden from readers.');
        self::assertFalse($read->canEditGrants);
        self::assertSame([2, 0, 14, 'Senior Person', 'Senior Person'], [$read->files, $read->directories, $read->size, $read->createdBy, $read->updatedBy], 'Intern is hidden from the Bursch.');

        $edit = $senior->directoryInfo($protokolle);
        self::assertInstanceOf(DirectoryInfoView::class, $edit);
        self::assertTrue($edit->canEditGrants, 'Writers of the parent change the grants.');
        self::assertSame([['Bursch', 'Status', 'read'], ['Senior', 'Funktion', 'write'], ['', '', 'read']], self::grants($edit->grants));
        $stale = $edit->grants[2]->group;
        self::assertSame([self::GONE, true], [$stale->ref, $stale->stale]);
        self::assertSame([2, 1], [$edit->files, $edit->directories]);

        $rootInfo = $senior->directoryInfo($root);
        self::assertInstanceOf(DirectoryInfoView::class, $rootInfo);
        self::assertFalse($rootInfo->canEditGrants, 'The grants of a root need files.manage.');
        self::assertSame(DirectoryInfoRefused::UnknownDirectory, $this->member('u-4', [self::KASSENWART])->directoryInfo($protokolle));
        $anonymous = $this->facade(Principal::anonymous())->directoryInfo($protokolle);
        self::assertInstanceOf(DirectoryInfoDenied::class, $anonymous);
        self::assertTrue($anonymous->principalIsAnonymous);
    }

    public function testGrantsAreChangedByWritersOfTheParent(): void
    {
        $root = $this->root('Kasse', [self::SENIOR => GrantLevel::Write, self::BURSCH => GrantLevel::Read]);
        $senior = $this->member('u-2', [self::SENIOR]);
        $bursch = $this->member('u-3', [self::BURSCH]);
        $belege = $this->directory($senior, $root, 'Belege');

        $set = $senior->setGrants($belege, [new GrantChange(self::SENIOR, GrantLevel::Write), new GrantChange(self::BURSCH, GrantLevel::Write)]);
        self::assertIsList($set);
        self::assertSame([['Bursch', 'Status', 'write'], ['Senior', 'Funktion', 'write']], self::grants($set));

        $own = $bursch->setGrants($belege, [new GrantChange(self::BURSCH, GrantLevel::Write)]);
        self::assertInstanceOf(SetGrantsDenied::class, $own, 'A writer of a directory does not change its own grants.');
        self::assertFalse($own->principalIsAnonymous);
        self::assertInstanceOf(SetGrantsDenied::class, $senior->setGrants($root, []), 'Only managers change the grants of a root.');
        self::assertIsList($this->manager()->setGrants($root, [new GrantChange(self::SENIOR, GrantLevel::Write)]));
        self::assertSame(SetGrantsRefused::UnknownDirectory, $bursch->setGrants($belege, []), 'Without read on the root, Belege is hidden.');
    }

    public function testOnlyKnownPositionsAndStatusesAreGranted(): void
    {
        $root = $this->root('Archiv', []);
        $this->staleGrant($root);
        $manager = $this->manager();

        self::assertSame(SetGrantsRefused::UnknownGroup, $manager->setGrants($root, [new GrantChange('members.member:m-1', GrantLevel::Read)]));
        self::assertSame(SetGrantsRefused::UnknownGroup, $manager->setGrants($root, [new GrantChange('semesters.position:unknown', GrantLevel::Read)]));
        self::assertSame(SetGrantsRefused::UnknownGroup, $manager->setGrants($root, [new GrantChange('access.group:admins', GrantLevel::Read)]));
        self::assertSame(SetGrantsRefused::UnknownDirectory, $manager->setGrants('00000000-0000-4000-8000-00000000f11e', []));

        $kept = $manager->setGrants($root, [new GrantChange(self::GONE, GrantLevel::Write), new GrantChange('semesters.position:altsenior', GrantLevel::Read)]);
        self::assertIsList($kept, 'A stale grant may stay, and an archived group may be granted.');
        self::assertSame([['Altsenior', 'Funktion', 'read'], ['', '', 'write']], self::grants($kept));

        $groups = $this->member('u-3', [self::BURSCH])->searchGroups('wart');
        self::assertIsList($groups);
        self::assertSame(['Bierwart', 'Kassenwart'], array_map(static fn (GroupOptionView $group): string => $group->name, $groups));
        self::assertInstanceOf(SearchGroupsDenied::class, $this->facade(Principal::anonymous())->searchGroups(''));
    }

    public function testGrantChangesAreLogged(): void
    {
        $root = $this->root('Fuchsmajor', [self::SENIOR => GrantLevel::Write]);
        $manager = $this->manager();

        self::assertIsList($manager->setGrants($root, [new GrantChange(self::SENIOR, GrantLevel::Read), new GrantChange(self::BURSCH, GrantLevel::Read)]));
        self::assertIsList($manager->setGrants($root, [new GrantChange(self::BURSCH, GrantLevel::Read), new GrantChange(self::SENIOR, GrantLevel::Read)]), 'An unchanged set is not logged.');

        $entries = $this->activity();
        self::assertCount(2, $entries, 'Setting the grants of the new root, then changing them.');
        $changed = array_values(array_filter($entries, static fn (array $entry): bool => str_contains(self::text($entry['detail']), '"before":{')));
        self::assertCount(1, $changed);
        $entry = $changed[0];
        self::assertSame(['grants', 'u-1', '/Fuchsmajor'.$this->suffix], [$entry['action'], $entry['user_ref'], $entry['path']]);
        self::assertSame(['before' => [self::SENIOR => 'write'], 'after' => [self::SENIOR => 'read', self::BURSCH => 'read']], json_decode(self::text($entry['detail']), true, flags: JSON_THROW_ON_ERROR));
        $kept = new \DateTimeImmutable(self::text($entry['occurred_at']))->diff(new \DateTimeImmutable(self::text($entry['expires_at'])));
        self::assertSame([1, 0], [$kept->y, $kept->m], 'Entries are kept for the retention of the settings, 12 months.');
    }

    public function testDeletedGroupsLoseTheirGrantsEverywhere(): void
    {
        $vorstand = $this->root('Vorstand', [self::SENIOR => GrantLevel::Write, self::BURSCH => GrantLevel::Read]);
        $protokolle = $this->directory($this->member('u-2', [self::SENIOR]), $vorstand, 'Protokolle');
        $manager = $this->manager();
        $bursch = $this->member('u-3', [self::BURSCH]);

        self::assertSame(GrantsOfFailure::Denied, $bursch->grantsOf(self::BURSCH));
        self::assertSame(RevokeAllFailure::Denied, $bursch->revokeAll(self::BURSCH));
        $granted = $manager->grantsOf(self::BURSCH);
        self::assertIsList($granted);
        $mine = array_values(array_filter($granted, fn (GrantedObject $object): bool => str_contains($object->label, $this->suffix)));
        self::assertSame(
            [['files', $vorstand, '/Vorstand'.$this->suffix, 'read'], ['files', $protokolle, '/Vorstand'.$this->suffix.'/Protokolle', 'read']],
            array_map(static fn (GrantedObject $object): array => [$object->owner, $object->objectId, $object->label, $object->level], $mine),
        );

        $connection = $this->persistence->connection();
        $connection->beginTransaction();
        self::assertNull($manager->revokeAll(self::BURSCH));
        $connection->rollBack();
        self::assertInstanceOf(ListingView::class, $bursch->list($protokolle), 'Revoking joins the transaction of the deletion, which was rolled back.');

        self::assertNull($manager->revokeAll(self::BURSCH));
        self::assertSame(ListRefused::UnknownDirectory, $bursch->list($vorstand));
        $revoked = array_map(static fn (array $entry): array => [$entry['action'], $entry['path']], $this->activity());
        self::assertSame([['revoke', '/Vorstand'.$this->suffix], ['revoke', '/Vorstand'.$this->suffix.'/Protokolle']], array_values(array_filter($revoked, static fn (array $entry): bool => 'revoke' === $entry[0])));
    }

    /**
     * The example of PRD 009: the Bierwart writes in /Bierwart/2026, the
     * Kassenwart only reads there, and /Senior/Intern without a grant of
     * its own stays hidden although /Senior is readable.
     */
    public function testThePathRuleDecidesAccess(): void
    {
        $bierwartRoot = $this->root('Bierwart', [self::BIERWART => GrantLevel::Write, self::KASSENWART => GrantLevel::Read]);
        $bierwart = $this->member('u-5', [self::BIERWART]);
        $kassenwart = $this->member('u-6', [self::KASSENWART]);
        $year = $this->directory($bierwart, $bierwartRoot, '2026');
        $seniorRoot = $this->root('Senior', [self::SENIOR => GrantLevel::Write, self::KASSENWART => GrantLevel::Read]);
        $intern = $this->directory($this->member('u-2', [self::SENIOR]), $seniorRoot, 'Intern');
        self::assertIsList($this->member('u-2', [self::SENIOR])->setGrants($intern, [new GrantChange(self::SENIOR, GrantLevel::Write)]));

        $this->upload($bierwart, $year, 'Bestand.xlsx', 'Kasten');
        $listing = $kassenwart->list($year);
        self::assertInstanceOf(ListingView::class, $listing);
        self::assertNotNull($listing->directory);
        self::assertFalse($listing->directory->canWrite, 'The Kassenwart sees /Bierwart/2026 read-only.');
        self::assertCount(1, $listing->entries);
        self::assertInstanceOf(UploadDenied::class, $kassenwart->upload($year, 'Rechnung.pdf', $this->temporary('x'), OnConflict::Ask));

        $senior = $kassenwart->list($seniorRoot);
        self::assertInstanceOf(ListingView::class, $senior);
        self::assertSame([], $senior->entries, 'Intern has no grant for the Kassenwart.');
        self::assertSame(ListRefused::UnknownDirectory, $kassenwart->list($intern));
    }

    /**
     * A root with grants, set by a manager.
     *
     * @param array<string, GrantLevel> $grants the level by group reference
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

    /**
     * A grant to a status that no longer exists, as a deletion before
     * revokeAll would leave it.
     */
    private function staleGrant(string $directoryId): void
    {
        $this->persistence->connection()->executeStatement('INSERT INTO files_grant (directory_id, group_ref, level) VALUES (?, ?, ?)', [$directoryId, self::GONE, 'read']);
    }

    private function directory(FilesFacade $facade, string $parentId, string $name): string
    {
        $directory = $facade->createDirectory($parentId, $name);
        self::assertInstanceOf(EntryView::class, $directory);
        $this->created[] = $directory->id;

        return $directory->id;
    }

    private function upload(FilesFacade $facade, string $directoryId, string $name, string $bytes): void
    {
        $file = $facade->upload($directoryId, $name, $this->temporary($bytes), OnConflict::Ask);
        self::assertInstanceOf(EntryView::class, $file);
        $this->created[] = $file->id;
    }

    private function temporary(string $bytes): string
    {
        $path = (string) tempnam(sys_get_temp_dir(), 'kcms-upload-');
        file_put_contents($path, $bytes);

        return $path;
    }

    /**
     * The activity entries of this test, oldest first.
     *
     * @return list<array<string, mixed>>
     */
    private function activity(): array
    {
        return $this->persistence->connection()->fetchAllAssociative(
            'SELECT action, user_ref, path, detail, occurred_at, expires_at FROM files_activity WHERE path LIKE ? ORDER BY occurred_at, action, path',
            ['%'.$this->suffix.'%'],
        );
    }

    /**
     * @param list<GrantView> $grants
     *
     * @return list<array{string, string, string}>
     */
    private static function grants(array $grants): array
    {
        return array_map(static fn (GrantView $grant): array => [$grant->group->name, $grant->group->kind, $grant->level->value], $grants);
    }

    private static function text(mixed $value): string
    {
        self::assertIsString($value);

        return $value;
    }

    private function manager(): FilesFacade
    {
        return $this->facade(Principal::user(self::user('u-1'), [FilesPermission::Manage->value]));
    }

    /**
     * @param list<string> $groups
     */
    private function member(string $user, array $groups): FilesFacade
    {
        return $this->facade(Principal::user(self::user($user), [], $groups));
    }

    private function facade(Principal $principal): FilesFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate($principal);
        $names = new class implements PersonNames {
            public function namesOf(array $userRefs): array
            {
                $known = ['u-1' => 'Anna Admin', 'u-2' => 'Senior Person', 'u-3' => 'Bursch Person'];

                return array_combine($userRefs, array_map(static fn (string $ref): string => $known[$ref] ?? 'Unbekannt', $userRefs));
            }
        };

        return new FilesFacade($this->persistence, new SystemClock(), $security, new NullLogger(), $this->storage, $names, new FilesMaintenanceLock(), new FilesTestGroups());
    }

    private static function user(string $value): UserReference
    {
        $user = UserReference::parse($value);
        self::assertInstanceOf(UserReference::class, $user);

        return $user;
    }
}

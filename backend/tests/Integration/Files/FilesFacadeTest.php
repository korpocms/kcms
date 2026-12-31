<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Files;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLock;
use Kcms\Features\Files\Domain\Extensions\MaintenanceLockFailure;
use Kcms\Features\Files\Domain\Extensions\PersonNames;
use Kcms\Features\Files\Domain\PublicApi\CreateDirectoryDenied;
use Kcms\Features\Files\Domain\PublicApi\CreateDirectoryNameTaken;
use Kcms\Features\Files\Domain\PublicApi\CreateDirectoryRefused;
use Kcms\Features\Files\Domain\PublicApi\Download;
use Kcms\Features\Files\Domain\PublicApi\DownloadDenied;
use Kcms\Features\Files\Domain\PublicApi\DownloadRefused;
use Kcms\Features\Files\Domain\PublicApi\EntryAt;
use Kcms\Features\Files\Domain\PublicApi\EntryAtDenied;
use Kcms\Features\Files\Domain\PublicApi\EntryAtRefused;
use Kcms\Features\Files\Domain\PublicApi\EntryView;
use Kcms\Features\Files\Domain\PublicApi\FilesFacade;
use Kcms\Features\Files\Domain\PublicApi\FilesPermission;
use Kcms\Features\Files\Domain\PublicApi\ListDenied;
use Kcms\Features\Files\Domain\PublicApi\ListingView;
use Kcms\Features\Files\Domain\PublicApi\ListRefused;
use Kcms\Features\Files\Domain\PublicApi\OnConflict;
use Kcms\Features\Files\Domain\PublicApi\UploadDenied;
use Kcms\Features\Files\Domain\PublicApi\UploadNameTaken;
use Kcms\Features\Files\Domain\PublicApi\UploadRefused;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Psr\Log\NullLogger;

/**
 * The Dateiablage through its facade against the database (PRD 009,
 * ADR 040): managers create roots, grants decide who reads and writes
 * along the path, and nodes a principal may not read answer like missing
 * ones. The test removes the rows and files it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class FilesFacadeTest extends DatabaseTestCase
{
    private const string SENIOR = 'semesters.position:senior';

    private const string BURSCH = 'members.status:bursch';

    private const string FUX = 'members.status:fux';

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
        $this->persistence->connection()->executeStatement('DELETE FROM files_activity WHERE path LIKE ?', ['%'.$this->suffix.'%']);
        foreach (array_reverse($this->created) as $id) {
            $this->persistence->connection()->executeStatement('DELETE FROM files_node WHERE id = ?', [$id]);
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

    public function testOnlyManagersCreateRoots(): void
    {
        $root = $this->manager()->createDirectory(null, 'Vorstand'.$this->suffix);
        self::assertInstanceOf(EntryView::class, $root);
        $this->created[] = $root->id;
        self::assertSame(['directory', 'Vorstand'.$this->suffix, 'Anna Admin'], [$root->kind, $root->name, $root->updatedBy]);

        $denied = $this->member('u-2', [self::SENIOR])->createDirectory(null, 'Eigene Ablage'.$this->suffix);
        self::assertInstanceOf(CreateDirectoryDenied::class, $denied);
        self::assertFalse($denied->principalIsAnonymous);

        $taken = $this->manager()->createDirectory(null, 'VORSTAND'.$this->suffix);
        self::assertInstanceOf(CreateDirectoryNameTaken::class, $taken);
        self::assertSame($root->id, $taken->existingId);
        self::assertSame(CreateDirectoryRefused::InvalidName, $this->manager()->createDirectory(null, 'Kasse: 2026'));
        self::assertSame(CreateDirectoryRefused::UnknownDirectory, $this->manager()->createDirectory('00000000-0000-4000-8000-00000000f11e', 'Neu'));
    }

    public function testGrantsDecideWhoReadsAndWrites(): void
    {
        $root = $this->root('Vorstand', [self::SENIOR => 'write', self::BURSCH => 'read']);
        $senior = $this->member('u-2', [self::SENIOR]);
        $bursch = $this->member('u-3', [self::BURSCH]);

        $protokolle = $senior->createDirectory($root, 'Protokolle');
        self::assertInstanceOf(EntryView::class, $protokolle);
        $this->created[] = $protokolle->id;
        $file = $this->upload($senior, $protokolle->id, 'Convent.pdf', "%PDF-1.7\n%%EOF\n");

        $listing = $bursch->list($protokolle->id);
        self::assertInstanceOf(ListingView::class, $listing);
        self::assertSame([$file->id], array_map(static fn (EntryView $entry): string => $entry->id, $listing->entries));
        self::assertNotNull($listing->directory);
        self::assertFalse($listing->directory->canWrite, 'The new directory has the grants of its parent.');
        self::assertSame([['Vorstand'.$this->suffix]], [array_map(static fn ($crumb): string => $crumb->name, $listing->directory->path)]);
        self::assertSame(['file', 'application/pdf', 15, 'Senior Person'], [$file->kind, $file->mediaType, $file->size, $file->updatedBy]);

        $upload = $bursch->upload($protokolle->id, 'Notiz.txt', $this->temporary('Hallo'), OnConflict::Ask);
        self::assertInstanceOf(UploadDenied::class, $upload);
        self::assertFalse($upload->principalIsAnonymous);
        $created = $bursch->createDirectory($protokolle->id, 'Privat');
        self::assertInstanceOf(CreateDirectoryDenied::class, $created);

        $download = $bursch->download($file->id);
        self::assertInstanceOf(Download::class, $download);
        self::assertSame(['Convent.pdf', 'application/pdf', true], [$download->name, $download->mediaType, $download->inline]);
        self::assertSame("%PDF-1.7\n%%EOF\n", file_get_contents($download->path));
    }

    public function testNodesWithoutReadAccessLookMissing(): void
    {
        $root = $this->root('Fuchsmajor', [self::BURSCH => 'read']);
        $file = $this->upload($this->manager(), $root, 'Fuxenprüfung.pdf', "%PDF-1.7\n");
        $fux = $this->member('u-4', [self::FUX]);

        self::assertSame(ListRefused::UnknownDirectory, $fux->list($root));
        self::assertSame(DownloadRefused::UnknownFile, $fux->download($file->id));
        self::assertSame(UploadRefused::UnknownDirectory, $fux->upload($root, 'a.txt', $this->temporary('a'), OnConflict::Ask));
        self::assertSame(CreateDirectoryRefused::UnknownDirectory, $fux->createDirectory($root, 'Neu'));
        self::assertSame(DownloadRefused::UnknownFile, $fux->download($root), 'A directory is no file to download.');

        $roots = $fux->list(null);
        self::assertInstanceOf(ListingView::class, $roots);
        self::assertNull($roots->directory);
        self::assertNotContains($root, array_map(static fn (EntryView $entry): string => $entry->id, $roots->entries));
        $visible = $this->member('u-3', [self::BURSCH])->list(null);
        self::assertInstanceOf(ListingView::class, $visible);
        self::assertContains($root, array_map(static fn (EntryView $entry): string => $entry->id, $visible->entries));
    }

    public function testAnonymousPrincipalsAreAskedToLogIn(): void
    {
        $root = $this->root('Archiv', [self::BURSCH => 'read']);
        $file = $this->upload($this->manager(), $root, 'Chronik.pdf', "%PDF-1.7\n");
        $anonymous = $this->facade(Principal::anonymous());

        self::assertEquals(new ListDenied(true), $anonymous->list(null));
        self::assertEquals(new DownloadDenied(true), $anonymous->download($file->id));
        self::assertEquals(new UploadDenied(true), $anonymous->upload($root, 'a.txt', $this->temporary('a'), OnConflict::Ask));
        self::assertEquals(new CreateDirectoryDenied(true), $anonymous->createDirectory($root, 'Neu'));
    }

    public function testAnExistingNameIsReportedOrNumbered(): void
    {
        $root = $this->root('Kasse', [self::SENIOR => 'write']);
        $senior = $this->member('u-2', [self::SENIOR]);
        $first = $this->upload($senior, $root, 'Haushalt.xlsx', 'v1');

        $taken = $senior->upload($root, 'HAUSHALT.xlsx', $this->temporary('v2'), OnConflict::Ask);
        self::assertInstanceOf(UploadNameTaken::class, $taken);
        self::assertSame($first->id, $taken->existingId);

        $second = $senior->upload($root, 'Haushalt.xlsx', $this->temporary('v2'), OnConflict::KeepBoth);
        self::assertInstanceOf(EntryView::class, $second);
        $this->created[] = $second->id;
        $third = $senior->upload($root, 'Haushalt.xlsx', $this->temporary('v3'), OnConflict::KeepBoth);
        self::assertInstanceOf(EntryView::class, $third);
        $this->created[] = $third->id;
        self::assertSame(['Haushalt (2).xlsx', 'Haushalt (3).xlsx'], [$second->name, $third->name]);
        self::assertSame(UploadRefused::InvalidName, $senior->upload($root, 'CON.txt', $this->temporary('x'), OnConflict::Ask));
    }

    public function testReplacingOverwritesTheFileInPlaceAndIsLogged(): void
    {
        $root = $this->root('Kasse', [self::SENIOR => 'write', self::BURSCH => 'write']);
        $senior = $this->member('u-2', [self::SENIOR]);
        $belege = $senior->createDirectory($root, 'Belege');
        self::assertInstanceOf(EntryView::class, $belege);
        $this->created[] = $belege->id;
        $first = $this->upload($senior, $belege->id, 'Haushalt.txt', 'v1');

        $replaced = $this->member('u-3', [self::BURSCH])->upload($belege->id, 'HAUSHALT.txt', $this->temporary("%PDF-1.7\n%%EOF\n"), OnConflict::Replace);

        self::assertInstanceOf(EntryView::class, $replaced);
        self::assertSame([$first->id, 'Haushalt.txt', 'application/pdf', 15, 'Bursch Person'], [$replaced->id, $replaced->name, $replaced->mediaType, $replaced->size, $replaced->updatedBy]);
        $listing = $senior->list($belege->id);
        self::assertInstanceOf(ListingView::class, $listing);
        self::assertSame([$first->id], array_map(static fn (EntryView $entry): string => $entry->id, $listing->entries));
        $download = $senior->download($first->id);
        self::assertInstanceOf(Download::class, $download);
        self::assertSame("%PDF-1.7\n%%EOF\n", file_get_contents($download->path));

        $activity = $this->persistence->connection()->fetchAllAssociative('SELECT user_ref, action, path, detail, occurred_at, expires_at FROM files_activity WHERE path LIKE ?', ['%'.$this->suffix.'%']);
        self::assertCount(1, $activity);
        [$entry] = $activity;
        self::assertSame(['u-3', 'replace', '/Kasse'.$this->suffix.'/Belege/Haushalt.txt'], [$entry['user_ref'], $entry['action'], $entry['path']]);
        self::assertIsString($entry['detail']);
        self::assertSame(['id' => $first->id, 'previousSize' => 2, 'size' => 15], json_decode($entry['detail'], true));
        self::assertIsString($entry['occurred_at']);
        self::assertIsString($entry['expires_at']);
        $occurred = new \DateTimeImmutable($entry['occurred_at']);
        self::assertEquals($occurred->add(new \DateInterval('P12M')), new \DateTimeImmutable($entry['expires_at']), 'Entries expire after the default retention of 12 months.');
    }

    public function testReplacingWaitsForABackup(): void
    {
        $root = $this->root('Fuchsmajor', [self::SENIOR => 'write']);
        $senior = $this->member('u-2', [self::SENIOR]);
        $file = $this->upload($senior, $root, 'Fuxenprüfung.txt', 'v1');
        $locked = $this->facade(Principal::user(self::user('u-2'), [], [self::SENIOR]), true);

        self::assertSame(UploadRefused::MaintenanceInProgress, $locked->upload($root, 'Fuxenprüfung.txt', $this->temporary('v2'), OnConflict::Replace));
        $download = $senior->download($file->id);
        self::assertInstanceOf(Download::class, $download);
        self::assertSame('v1', file_get_contents($download->path));
        $new = $locked->upload($root, 'Fuxenstunde.txt', $this->temporary('neu'), OnConflict::Replace);
        self::assertInstanceOf(EntryView::class, $new, 'New files may be uploaded while a backup runs.');
        $this->created[] = $new->id;
        self::assertSame(UploadRefused::MaintenanceLockFailed, $this->facade(Principal::user(self::user('u-2'), [], [self::SENIOR]), null)->upload($root, 'Fuxenprüfung.txt', $this->temporary('v2'), OnConflict::Replace));
    }

    public function testAFileNeverReplacesADirectory(): void
    {
        $root = $this->root('Archiv', [self::SENIOR => 'write']);
        $senior = $this->member('u-2', [self::SENIOR]);
        $directory = $senior->createDirectory($root, 'Chronik');
        self::assertInstanceOf(EntryView::class, $directory);
        $this->created[] = $directory->id;

        $taken = $senior->upload($root, 'chronik', $this->temporary('x'), OnConflict::Replace);

        self::assertInstanceOf(UploadNameTaken::class, $taken);
        self::assertSame($directory->id, $taken->existingId);
    }

    public function testListingsShowDirectoriesFirstByName(): void
    {
        $root = $this->root('Bierwart', [self::SENIOR => 'write']);
        $senior = $this->member('u-2', [self::SENIOR]);
        $this->upload($senior, $root, 'zapfplan.pdf', "%PDF-1.7\n");
        $this->upload($senior, $root, 'Bestand.txt', 'Fässer');
        foreach (['Rechnungen', 'archiv'] as $name) {
            $directory = $senior->createDirectory($root, $name);
            self::assertInstanceOf(EntryView::class, $directory);
            $this->created[] = $directory->id;
        }

        $listing = $senior->list($root);

        self::assertInstanceOf(ListingView::class, $listing);
        self::assertSame(['archiv', 'Rechnungen', 'Bestand.txt', 'zapfplan.pdf'], array_map(static fn (EntryView $entry): string => $entry->name, $listing->entries));
        self::assertNotNull($listing->directory);
        self::assertTrue($listing->directory->canWrite);
        self::assertSame([], $listing->directory->path);
    }

    public function testAnEntryIsFoundByItsNames(): void
    {
        $root = $this->root('Kasse', [self::SENIOR => 'write']);
        $senior = $this->member('u-2', [self::SENIOR]);
        $belege = $senior->createDirectory($root, 'Bäcker');
        self::assertInstanceOf(EntryView::class, $belege);
        $this->created[] = $belege->id;
        $file = $this->upload($senior, $belege->id, 'Rechnung.pdf', '%PDF-1.7');
        $device = $this->facade(Principal::user(self::user('u-2'), [FilesPermission::Mount->value], [self::SENIOR]));
        $kasse = 'Kasse'.$this->suffix;

        $above = $device->entryAt([]);
        self::assertInstanceOf(EntryAt::class, $above);
        self::assertNull($above->entry);
        foreach ([[[$kasse], $root], [[$kasse, 'Bäcker'], $belege->id], [[$kasse, "BA\u{0308}CKER"], $belege->id], [[$kasse, 'Bäcker', 'rechnung.PDF'], $file->id]] as [$names, $id]) {
            $found = $device->entryAt($names);
            self::assertInstanceOf(EntryAt::class, $found);
            self::assertSame($id, $found->entry?->id);
        }
        $download = $device->download($file->id);
        self::assertInstanceOf(Download::class, $download);
        self::assertSame($download->etag, $file->etag);
        self::assertNull($belege->etag);

        foreach ([['Fehlt'], [$kasse, 'Fehlt'], [$kasse, 'Bäcker', 'Rechnung.pdf', 'x'], [$kasse, ''], [$kasse, 'a/b'], [$kasse, "\xFF"], [$kasse, 'CON'], ['Bäcker']] as $names) {
            self::assertSame(EntryAtRefused::UnknownEntry, $device->entryAt($names));
        }
        $stranger = $this->facade(Principal::user(self::user('u-3'), [FilesPermission::Mount->value], [self::FUX]));
        self::assertSame(EntryAtRefused::UnknownEntry, $stranger->entryAt([$kasse]));
        self::assertSame(EntryAtRefused::UnknownEntry, $stranger->entryAt([$kasse, 'Bäcker', 'Rechnung.pdf']));
    }

    public function testOnlyFilesWebdavFindsEntriesByName(): void
    {
        foreach ([[$this->manager(), false], [$this->member('u-2', [self::SENIOR]), false], [$this->facade(Principal::anonymous()), true]] as [$facade, $anonymous]) {
            foreach ([[], ['Kasse']] as $names) {
                $denied = $facade->entryAt($names);
                self::assertInstanceOf(EntryAtDenied::class, $denied);
                self::assertSame($anonymous, $denied->principalIsAnonymous);
            }
        }
    }

    /**
     * A root with grants, which S7 will set through the facade.
     *
     * @param array<string, string> $grants the level by group reference
     */
    private function root(string $name, array $grants): string
    {
        $root = $this->manager()->createDirectory(null, $name.$this->suffix);
        self::assertInstanceOf(EntryView::class, $root);
        $this->created[] = $root->id;
        foreach ($grants as $group => $level) {
            $this->persistence->connection()->executeStatement('INSERT INTO files_grant (directory_id, group_ref, level) VALUES (?, ?, ?)', [$root->id, $group, $level]);
        }

        return $root->id;
    }

    private function upload(FilesFacade $facade, string $directoryId, string $name, string $bytes): EntryView
    {
        $file = $facade->upload($directoryId, $name, $this->temporary($bytes), OnConflict::Ask);
        self::assertInstanceOf(EntryView::class, $file);
        $this->created[] = $file->id;

        return $file;
    }

    private function temporary(string $bytes): string
    {
        $path = (string) tempnam(sys_get_temp_dir(), 'kcms-upload-');
        file_put_contents($path, $bytes);

        return $path;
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

    /**
     * @param null|bool $locked whether a backup runs; null if the lock cannot be read
     */
    private function facade(Principal $principal, ?bool $locked = false): FilesFacade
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

        $lock = new readonly class($locked) implements MaintenanceLock {
            public function __construct(private ?bool $locked) {}

            public function isLocked(): bool|MaintenanceLockFailure
            {
                return $this->locked ?? MaintenanceLockFailure::Unavailable;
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

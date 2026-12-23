<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Files\Domain\Internal;

use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Files\Domain\Internal\ReadableTree;
use Kcms\Features\Files\Domain\Model\DirectoryWithGrants;
use Kcms\Features\Files\Domain\Model\Level;
use PHPUnit\Framework\TestCase;

/**
 * The readable directories of a search (ADR 044): the path rule of
 * PathAccess, evaluated once for the whole tree.
 *
 * The tree: Vorstand (Senior write, Bursch read) › Protokolle (Bursch
 * read) › Sitzungen 2026 (Bursch read); Vorstand › Geheim (Senior write)
 * › Offen (Bursch read); Fuchsmajor (Fux read) › Protokolle (Fux read).
 *
 * @internal
 *
 * @coversNothing
 */
final class ReadableTreeTest extends TestCase
{
    private const string SENIOR = 'semesters.position:senior';

    private const string BURSCH = 'members.status:bursch';

    private const string FUX = 'members.status:fux';

    public function testReadingNeedsAGrantOnEveryDirectoryOfThePath(): void
    {
        $bursch = self::tree([self::BURSCH]);

        self::assertSame(['vorstand', 'protokolle', 'sitzungen'], $bursch->readableIds());
        self::assertFalse($bursch->isReadable('geheim'));
        self::assertFalse($bursch->isReadable('offen'), 'A readable directory below an unreadable one is not readable.');
        self::assertSame('protokolle', $bursch->parentOf('sitzungen'));
        self::assertNull($bursch->parentOf('vorstand'));

        $senior = self::tree([self::SENIOR]);
        self::assertSame(['vorstand', 'geheim'], $senior->readableIds(), 'Grants are not inherited.');

        self::assertSame([], self::tree([])->readableIds());
    }

    public function testManagersReadEveryDirectory(): void
    {
        $tree = ReadableTree::build(self::directories(), self::member([]), true);

        self::assertSame(['vorstand', 'fuchsmajor', 'protokolle', 'geheim', 'fux-protokolle', 'sitzungen', 'offen'], $tree->readableIds());
    }

    public function testPathsNameTheDirectoriesFromTheRootDown(): void
    {
        $tree = self::tree([self::BURSCH]);

        self::assertSame(['Vorstand', 'Protokolle', 'Sitzungen 2026'], $tree->pathNames('sitzungen'));
        self::assertSame(['Vorstand'], $tree->pathNames('vorstand'));
        self::assertSame([], $tree->pathNames('geheim'), 'An unreadable directory has no path.');
    }

    public function testAWordMatchesADirectoryAndEverythingBelowIt(): void
    {
        $tree = self::tree([self::BURSCH, self::FUX]);

        self::assertSame(['protokolle', 'fux-protokolle', 'sitzungen'], $tree->idsWhosePathMatches('protokoll'));
        self::assertSame(['sitzungen'], $tree->idsWhosePathMatches('2026'));
        self::assertSame(['vorstand', 'protokolle', 'sitzungen'], $tree->idsWhosePathMatches('VORST'));
        self::assertSame([], $tree->idsWhosePathMatches('tokoll'), 'Path words match by their start.');
        self::assertSame(['fuchsmajor', 'fux-protokolle'], $tree->idsWhosePathMatches('Füchsmajor'), 'Accents are folded.');
        self::assertSame([], $tree->idsWhosePathMatches('geheim'), 'Unreadable directories never match.');
        self::assertSame(['sitzungen'], $tree->idsWhosePathMatches('sitzungen 2026'));
        self::assertSame([], $tree->idsWhosePathMatches('-'));
    }

    public function testAFolderFilterNamesFoldersByNameOrByPath(): void
    {
        $tree = self::tree([self::BURSCH, self::FUX]);

        self::assertSame(['protokolle', 'fux-protokolle'], $tree->idsOfFolder('protokolle'));
        self::assertSame(['protokolle'], $tree->idsOfFolder('Vorstand/Protokolle'));
        self::assertSame(['fux-protokolle'], $tree->idsOfFolder('/fuchsmajor/protokolle/'));
        self::assertSame([], $tree->idsOfFolder('Protok'), 'A folder name matches as a whole.');
        self::assertSame([], $tree->idsOfFolder('Geheim'));
        self::assertSame([], $tree->idsOfFolder(''));

        self::assertSame(['vorstand', 'protokolle', 'sitzungen'], $tree->idsBelow(['vorstand']));
        self::assertSame(['protokolle', 'fux-protokolle', 'sitzungen'], $tree->idsBelow(['protokolle', 'fux-protokolle', 'geheim']));
    }

    /**
     * @param list<string> $groups
     */
    private static function tree(array $groups): ReadableTree
    {
        return ReadableTree::build(self::directories(), self::member($groups), false);
    }

    /**
     * Children before their parents, to show the order does not matter.
     *
     * @return list<DirectoryWithGrants>
     */
    private static function directories(): array
    {
        return [
            new DirectoryWithGrants('sitzungen', 'protokolle', 'Sitzungen 2026', [self::BURSCH => Level::Read]),
            new DirectoryWithGrants('offen', 'geheim', 'Offen', [self::BURSCH => Level::Read]),
            new DirectoryWithGrants('protokolle', 'vorstand', 'Protokolle', [self::BURSCH => Level::Read]),
            new DirectoryWithGrants('geheim', 'vorstand', 'Geheim', [self::SENIOR => Level::Write]),
            new DirectoryWithGrants('vorstand', null, 'Vorstand', [self::SENIOR => Level::Write, self::BURSCH => Level::Read]),
            new DirectoryWithGrants('fux-protokolle', 'fuchsmajor', 'Protokolle', [self::FUX => Level::Read]),
            new DirectoryWithGrants('fuchsmajor', null, 'Fuchsmajor', [self::FUX => Level::Read]),
        ];
    }

    /**
     * @param list<string> $groups
     */
    private static function member(array $groups): Principal
    {
        $user = UserReference::parse('u-1');
        self::assertInstanceOf(UserReference::class, $user);

        return Principal::user($user, [], $groups);
    }
}

<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Files\Domain\Internal;

use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Files\Domain\Internal\PathAccess;
use Kcms\Features\Files\Domain\Model\Access;
use Kcms\Features\Files\Domain\Model\Level;
use Kcms\Features\Files\Domain\Model\PathStep;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * The access model of the Dateiablage (ADR 040): reading needs read on
 * every directory of the path, writing also write on the last one;
 * grants do not inherit; managers pass every check; roots and their
 * grants belong to managers; a directory's grants belong to the writers
 * of its parent.
 *
 * The tree of the examples: Vorstand (Senior write, Consenior read) ›
 * Protokolle (Senior write, Consenior write, Bursch read) › Geheim
 * (Senior write). Fuchsmajor (Fuchsmajor write, Fux read) is a second
 * root.
 *
 * @internal
 *
 * @coversNothing
 */
final class PathAccessTest extends TestCase
{
    private const string SENIOR = 'semesters.position:senior';

    private const string CONSENIOR = 'semesters.position:consenior';

    private const string FUCHSMAJOR = 'semesters.position:fuchsmajor';

    private const string BURSCH = 'members.status:bursch';

    private const string FUX = 'members.status:fux';

    /**
     * @param list<string> $groups
     */
    #[DataProvider('accessAlongThePath')]
    public function testAccessFollowsThePathRule(string $directory, array $groups, Access $expected): void
    {
        self::assertSame($expected, PathAccess::evaluate(self::path($directory), self::member($groups), false));
    }

    /**
     * @return iterable<string, array{string, list<string>, Access}>
     */
    public static function accessAlongThePath(): iterable
    {
        yield 'a writer of a root writes it' => ['Vorstand', [self::SENIOR], Access::Write];

        yield 'a reader of a root reads it' => ['Vorstand', [self::CONSENIOR], Access::Read];

        yield 'a group without a grant on the root sees nothing' => ['Vorstand', [self::BURSCH], Access::None];

        yield 'reading below needs read on every directory above' => ['Vorstand/Protokolle', [self::BURSCH], Access::None];

        yield 'write on a directory with read above writes it' => ['Vorstand/Protokolle', [self::CONSENIOR], Access::Write];

        yield 'write above does not inherit to a directory without a grant' => ['Vorstand/Protokolle/Geheim', [self::CONSENIOR], Access::None];

        yield 'write on every directory writes the deepest' => ['Vorstand/Protokolle/Geheim', [self::SENIOR], Access::Write];

        yield 'one group may grant read above and another write below' => ['Vorstand/Protokolle', [self::BURSCH, self::CONSENIOR], Access::Write];

        yield 'groups of the other root do not help' => ['Vorstand', [self::FUCHSMAJOR, self::FUX], Access::None];

        yield 'a status reads the root granted to it' => ['Fuchsmajor', [self::FUX], Access::Read];

        yield 'the highest level of the principal\'s groups counts' => ['Fuchsmajor', [self::FUX, self::FUCHSMAJOR], Access::Write];

        yield 'a principal without groups sees nothing' => ['Vorstand', [], Access::None];
    }

    public function testFilesHaveTheAccessOfTheirDirectory(): void
    {
        // A file's path ends with its directory: a reader of Protokolle reads its files, a writer changes them.
        $protokolle = self::path('Vorstand/Protokolle');

        self::assertSame(Access::None, PathAccess::evaluate($protokolle, self::member([self::BURSCH]), false), 'Bursch reads Protokolle, but not Vorstand above it.');
        self::assertSame(Access::Write, PathAccess::evaluate($protokolle, self::member([self::CONSENIOR]), false));
        self::assertFalse(PathAccess::evaluate(self::path('Vorstand'), self::member([self::CONSENIOR]), false)->canWrite(), 'A reader of Vorstand may not change the files directly in it.');
    }

    public function testWritingADirectoryItselfNeedsWriteOnItsParent(): void
    {
        $consenior = self::member([self::CONSENIOR]);

        // Consenior writes in Protokolle, but renaming, moving, or deleting Protokolle needs write on Vorstand.
        self::assertTrue(PathAccess::evaluate(self::path('Vorstand/Protokolle'), $consenior, false)->canWrite());
        self::assertFalse(PathAccess::evaluate(self::path('Vorstand'), $consenior, false)->canWrite());
        // Senior writes Vorstand and so may change Protokolle itself.
        self::assertTrue(PathAccess::evaluate(self::path('Vorstand'), self::member([self::SENIOR]), false)->canWrite());
    }

    public function testManagersPassEveryCheck(): void
    {
        $manager = self::member([]);

        foreach (['Vorstand', 'Vorstand/Protokolle/Geheim', 'Fuchsmajor'] as $directory) {
            self::assertSame(Access::Write, PathAccess::evaluate(self::path($directory), $manager, true), $directory);
        }
        self::assertSame(Access::Write, PathAccess::evaluate([], $manager, true), 'Managers create roots.');
    }

    public function testOnlyManagersWriteAtTheLevelOfTheRoots(): void
    {
        self::assertSame(Access::None, PathAccess::evaluate([], self::member([self::SENIOR, self::FUCHSMAJOR]), false));
        self::assertSame(Access::None, PathAccess::evaluate([], Principal::anonymous(), false));
    }

    public function testAnonymousPrincipalsSeeNothing(): void
    {
        self::assertSame(Access::None, PathAccess::evaluate(self::path('Vorstand'), Principal::anonymous(['files.manage']), false));
    }

    public function testGrantsOfARootBelongToManagers(): void
    {
        self::assertFalse(PathAccess::canEditGrants([], self::member([self::SENIOR]), false), 'Not even a writer of the root.');
        self::assertTrue(PathAccess::canEditGrants([], self::member([]), true));
    }

    public function testGrantsOfADirectoryBelongToTheWritersOfItsParent(): void
    {
        $toProtokolle = self::path('Vorstand');
        $toGeheim = self::path('Vorstand/Protokolle');

        self::assertTrue(PathAccess::canEditGrants($toProtokolle, self::member([self::SENIOR]), false));
        self::assertFalse(PathAccess::canEditGrants($toProtokolle, self::member([self::CONSENIOR]), false), 'Consenior may write Protokolle, but not change its grants.');
        self::assertTrue(PathAccess::canEditGrants($toGeheim, self::member([self::CONSENIOR]), false), 'Consenior writes Protokolle and so sets the grants of its subdirectories.');
        self::assertFalse(PathAccess::canEditGrants($toGeheim, self::member([self::BURSCH]), false));
        self::assertTrue(PathAccess::canEditGrants($toGeheim, self::member([]), true));
    }

    public function testAccessAnswersWhatItAllows(): void
    {
        self::assertSame([false, false], [Access::None->canRead(), Access::None->canWrite()]);
        self::assertSame([true, false], [Access::Read->canRead(), Access::Read->canWrite()]);
        self::assertSame([true, true], [Access::Write->canRead(), Access::Write->canWrite()]);
    }

    /**
     * The directories from the root down to the one named, with their
     * grants.
     *
     * @return list<PathStep>
     */
    private static function path(string $directory): array
    {
        $grants = [
            'Vorstand' => [self::SENIOR => Level::Write, self::CONSENIOR => Level::Read],
            'Protokolle' => [self::SENIOR => Level::Write, self::CONSENIOR => Level::Write, self::BURSCH => Level::Read],
            'Geheim' => [self::SENIOR => Level::Write],
            'Fuchsmajor' => [self::FUCHSMAJOR => Level::Write, self::FUX => Level::Read],
        ];

        return array_map(static fn (string $name): PathStep => new PathStep($name, $grants[$name]), explode('/', $directory));
    }

    /**
     * @param list<string> $groups
     */
    private static function member(array $groups): Principal
    {
        $user = UserReference::parse('5d2c3f0e-0000-4000-8000-000000000001');
        self::assertInstanceOf(UserReference::class, $user);

        return Principal::user($user, [], $groups);
    }
}

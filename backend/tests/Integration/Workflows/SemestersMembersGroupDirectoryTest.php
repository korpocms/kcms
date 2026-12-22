<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Workflows;

use Kcms\App\Workflows\MembersMemberDirectory;
use Kcms\App\Workflows\SemestersMembersGroupDirectory;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Security\PublicApi\DescribeGroupsFailure;
use Kcms\Core\Security\PublicApi\DirectoryGroup;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\SearchGroupsFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * The positions and statuses as groups, against the database: every
 * logged-in user finds them without a permission of Semesters or
 * Members, search leaves archived positions out, describe includes them.
 * The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class SemestersMembersGroupDirectoryTest extends DatabaseTestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        $this->migrateCore();
        $connection = $this->persistence->connection();
        $connection->executeStatement("INSERT INTO semesters_position (id, display_name, sort_order, abbreviation, is_charge, is_archived) VALUES
            ('gd-test-bierwart', 'Bierwart', 900, NULL, 0, 0), ('gd-test-bierkasse', 'Bierkassenwart', 901, NULL, 0, 1), ('gd-test-senior', 'Senior', 902, 'x', 1, 0)");
        $connection->executeStatement("INSERT INTO members_status (id, display_name, sort_order) VALUES
            ('gd-test-bierfux', 'Bierfux', 900), ('gd-test-ah', 'Alter Herr', 901)");
    }

    protected function tearDown(): void
    {
        $connection = $this->persistence->connection();
        $connection->executeStatement("DELETE FROM semesters_position WHERE id LIKE 'gd-test-%'");
        $connection->executeStatement("DELETE FROM members_status WHERE id LIKE 'gd-test-%'");
        parent::tearDown();
    }

    public function testSearchFindsTheGroupsThatCanBeChosenByPartOfTheirName(): void
    {
        $found = $this->directory(Principal::user(TestUserReference::of('u-1'), []))->search('bier', 50);

        self::assertIsList($found);
        self::assertEquals([
            new DirectoryGroup('members.status:gd-test-bierfux', 'Bierfux', 'Status', false),
            new DirectoryGroup('semesters.position:gd-test-bierwart', 'Bierwart', 'Funktion', false),
        ], self::ownGroups($found), 'The archived Bierkassenwart is left out.');
    }

    public function testSearchReturnsAtMostTheLimit(): void
    {
        $found = $this->directory(Principal::user(TestUserReference::of('u-1'), []))->search('Bier', 1);

        self::assertIsList($found);
        self::assertCount(1, $found);
    }

    public function testDescribeIncludesArchivedGroupsAndLeavesUnknownOnesOut(): void
    {
        $described = $this->directory(Principal::user(TestUserReference::of('u-1'), []))->describe([
            'semesters.position:gd-test-bierkasse',
            'members.status:gd-test-ah',
            'semesters.position:gd-test-gone',
            'members.member:gd-test-someone',
        ]);

        self::assertEquals([
            'semesters.position:gd-test-bierkasse' => new DirectoryGroup('semesters.position:gd-test-bierkasse', 'Bierkassenwart', 'Funktion', true),
            'members.status:gd-test-ah' => new DirectoryGroup('members.status:gd-test-ah', 'Alter Herr', 'Status', false),
        ], $described);
    }

    public function testAVisitorIsDenied(): void
    {
        $directory = $this->directory(Principal::anonymous());

        self::assertSame(SearchGroupsFailure::Denied, $directory->search('Bier', 10));
        self::assertSame(DescribeGroupsFailure::Denied, $directory->describe(['members.status:gd-test-ah']));
    }

    private function directory(Principal $principal): SemestersMembersGroupDirectory
    {
        $security = new Security(new NullLogger());
        $security->authenticate($principal);
        $members = new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger());

        return new SemestersMembersGroupDirectory(
            new SemestersFacade($this->persistence, $security, new NullLogger(), new MembersMemberDirectory($members)),
            $members,
        );
    }

    /**
     * The groups this test created, as other tests or the development
     * data may have groups with the same names.
     *
     * @param list<DirectoryGroup> $groups
     *
     * @return list<DirectoryGroup>
     */
    private static function ownGroups(array $groups): array
    {
        return array_values(array_filter($groups, static fn (DirectoryGroup $group): bool => str_contains($group->ref, ':gd-test-')));
    }
}

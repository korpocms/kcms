<?php

declare(strict_types=1);

namespace Kcms\Tests\Integration\Birthdays;

use Kcms\App\Workflows\MembersBirthdaysDirectory;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\MigrationRunner;
use Kcms\Core\Database\PublicApi\MigrationSet;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Birthdays\Domain\PublicApi\BirthdaysBetweenDenied;
use Kcms\Features\Birthdays\Domain\PublicApi\BirthdaysFacade;
use Kcms\Features\Birthdays\Domain\PublicApi\BirthdayView;
use Kcms\Features\Members\Domain\PublicApi\MemberDetails;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Tests\Integration\Database\DatabaseTestCase;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Psr\Log\NullLogger;

/**
 * The milestone birthdays against the database, with the days of birth
 * of the Members feature. The test removes the rows it creates.
 *
 * @internal
 *
 * @coversNothing
 */
final class BirthdaysTest extends DatabaseTestCase
{
    /** @var list<string> */
    private array $ids = [];

    protected function setUp(): void
    {
        parent::setUp();
        self::assertIsList(new MigrationRunner($this->persistence, new NullLogger())->migrate(MigrationSet::core(self::checkoutPaths())));
        $members = $this->members(Principal::user(TestUserReference::of('u-admin'), ['members.all.manage']));
        foreach ([['Otto', '1946-06-01'], ['Max', '1980-06-01'], ['Gerd', '1945-06-01']] as [$name, $birthDate]) {
            $member = $members->saveMember(null, $name, 'Geburtstag', $this->testStatus(), '2000-01-01');
            self::assertInstanceOf(MemberDetails::class, $member);
            $this->ids[] = $member->id;
            $this->persistence->connection()->executeStatement('UPDATE members_member SET birth_date = ? WHERE id = ?', [$birthDate, $member->id]);
        }
        self::assertInstanceOf(MemberDetails::class, $members->saveDates($this->ids[2], null, '2020-01-01'));
    }

    protected function tearDown(): void
    {
        $this->persistence->connection()->executeStatement('DELETE FROM members_member WHERE id IN (?, ?, ?)', $this->ids);
        parent::tearDown();
    }

    public function testLoggedInUsersSeeTheMilestonesOfCurrentMembers(): void
    {
        $birthdays = $this->birthdays(Principal::user(TestUserReference::of('u-1'), []))->birthdaysBetween('2026-01-01', '2027-01-01');

        self::assertIsList($birthdays);
        self::assertEquals(
            [new BirthdayView($this->ids[0], 'Otto Geburtstag', '2026-06-01', 80)],
            array_values(array_filter($birthdays, fn (BirthdayView $birthday): bool => in_array($birthday->memberId, $this->ids, true))),
            'Max turns 46, which does not count; Gerd died.',
        );
        self::assertInstanceOf(BirthdaysBetweenDenied::class, $this->birthdays(Principal::anonymous())->birthdaysBetween('2026-01-01', '2027-01-01'));
    }

    private function birthdays(Principal $principal): BirthdaysFacade
    {
        return new BirthdaysFacade(new MembersBirthdaysDirectory($this->members($principal)));
    }

    private function members(Principal $principal): MembersFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate($principal);

        return new MembersFacade($this->persistence, new SystemClock(), $security, new NullLogger());
    }
}

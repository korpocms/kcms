<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Semesters\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Semesters\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Semesters\Domain\Extensions\MemberDirectory;
use Kcms\Features\Semesters\Domain\Extensions\MembersDenied;
use Kcms\Features\Semesters\Domain\Extensions\MembersFailure;
use Kcms\Features\Semesters\Domain\Extensions\MembershipsFailure;
use Kcms\Features\Semesters\Domain\Extensions\MembershipsUnavailable;
use Kcms\Features\Semesters\Domain\Extensions\MembersUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\AddAssignmentDenied;
use Kcms\Features\Semesters\Domain\PublicApi\AddAssignmentRefused;
use Kcms\Features\Semesters\Domain\PublicApi\ArchivePositionDenied;
use Kcms\Features\Semesters\Domain\PublicApi\AssignmentQuery;
use Kcms\Features\Semesters\Domain\PublicApi\DeletePositionDenied;
use Kcms\Features\Semesters\Domain\PublicApi\DeletePositionRefused;
use Kcms\Features\Semesters\Domain\PublicApi\DeleteSemesterDenied;
use Kcms\Features\Semesters\Domain\PublicApi\DeleteSemesterRefused;
use Kcms\Features\Semesters\Domain\PublicApi\DischargeDenied;
use Kcms\Features\Semesters\Domain\PublicApi\DischargeRefused;
use Kcms\Features\Semesters\Domain\PublicApi\JubileesUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\MemberChoicesDenied;
use Kcms\Features\Semesters\Domain\PublicApi\MemberChoicesUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\PositionGroupsUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\PositionHoldersOnDenied;
use Kcms\Features\Semesters\Domain\PublicApi\PositionHoldersOnUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsHeldOnFailure;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberRefused;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsOfMemberUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\PositionsUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\RemoveAssignmentDenied;
use Kcms\Features\Semesters\Domain\PublicApi\RemoveAssignmentRefused;
use Kcms\Features\Semesters\Domain\PublicApi\ReorderPositionsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\ReorderPositionsUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SavePositionDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SavePositionRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SaveSemesterDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SaveSemesterRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SaveSettingsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SaveSettingsRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SearchAssignmentsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SearchAssignmentsUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SearchSemestersDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SearchSemestersUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterQuery;
use Kcms\Features\Semesters\Domain\PublicApi\SemesterRefused;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersFacade;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersPermission;
use Kcms\Features\Semesters\Domain\PublicApi\SemestersUnavailable;
use Kcms\Features\Semesters\Domain\PublicApi\SettingsDenied;
use Kcms\Features\Semesters\Domain\PublicApi\SettingsUnavailable;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17: every method is protected, and each returns
 * its denied failure for a user without the feature's permissions, before
 * it touches the database.
 *
 * @internal
 *
 * @coversNothing
 */
final class SemestersFacadeTest extends TestCase
{
    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(SemestersFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(SemestersFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([], [])));
    }

    /**
     * @return iterable<string, array{\Closure(SemestersFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'semesters' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->semesters()) instanceof SemestersDenied ? $denied->principalIsAnonymous : null];

        yield 'semester' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->semester('sem-1')) instanceof SemesterDenied ? $denied->principalIsAnonymous : null];

        yield 'searchSemesters' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->searchSemesters(new SemesterQuery(['WS']))) instanceof SearchSemestersDenied ? $denied->principalIsAnonymous : null];

        yield 'searchAssignments' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->searchAssignments(new AssignmentQuery(['Senior']))) instanceof SearchAssignmentsDenied ? $denied->principalIsAnonymous : null];

        yield 'saveSemester' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->saveSemester(null, 'WS', '2026-10-01')) instanceof SaveSemesterDenied ? $denied->principalIsAnonymous : null];

        yield 'deleteSemester' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->deleteSemester('sem-1')) instanceof DeleteSemesterDenied ? $denied->principalIsAnonymous : null];

        yield 'positions' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->positions()) instanceof PositionsDenied ? $denied->principalIsAnonymous : null];

        yield 'positionHoldersOn' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->positionHoldersOn('2026-12-22')) instanceof PositionHoldersOnDenied ? $denied->principalIsAnonymous : null];

        yield 'settings' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->settings()) instanceof SettingsDenied ? $denied->principalIsAnonymous : null];

        yield 'saveSettings' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->saveSettings(28)) instanceof SaveSettingsDenied ? $denied->principalIsAnonymous : null];

        yield 'savePosition' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->savePosition(null, 'Senior', 'x', true)) instanceof SavePositionDenied ? $denied->principalIsAnonymous : null];

        yield 'reorderPositions' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->reorderPositions(['p-1'])) instanceof ReorderPositionsDenied ? $denied->principalIsAnonymous : null];

        yield 'archivePosition' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->archivePosition('p-1', true)) instanceof ArchivePositionDenied ? $denied->principalIsAnonymous : null];

        yield 'deletePosition' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->deletePosition('p-1')) instanceof DeletePositionDenied ? $denied->principalIsAnonymous : null];

        yield 'addAssignment' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->addAssignment('sem-1', 'p-1', 'm-1')) instanceof AddAssignmentDenied ? $denied->principalIsAnonymous : null];

        yield 'removeAssignment' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->removeAssignment('sem-1', 'p-1', 'm-1')) instanceof RemoveAssignmentDenied ? $denied->principalIsAnonymous : null];

        yield 'discharge' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->discharge('sem-1', 'p-1', 'm-1', true)) instanceof DischargeDenied ? $denied->principalIsAnonymous : null];

        yield 'memberChoices' => [static fn (SemestersFacade $facade): ?bool => ($denied = $facade->memberChoices()) instanceof MemberChoicesDenied ? $denied->principalIsAnonymous : null];
    }

    public function testAnUnreachableDatabaseIsAFailureOfEveryMethod(): void
    {
        $facade = self::facade(SemestersPermission::cases(), []);

        self::assertSame(SemestersUnavailable::DatabaseFailed, $facade->semesters());
        self::assertSame(SemesterRefused::DatabaseFailed, $facade->semester('sem-1'));
        self::assertSame(SearchSemestersUnavailable::DatabaseFailed, $facade->searchSemesters(new SemesterQuery(['WS'])));
        self::assertSame(SearchAssignmentsUnavailable::DatabaseFailed, $facade->searchAssignments(new AssignmentQuery(['Senior'])));
        self::assertSame(SaveSemesterRefused::DatabaseFailed, $facade->saveSemester(null, 'WS', '2026-10-01'));
        self::assertSame(DeleteSemesterRefused::DatabaseFailed, $facade->deleteSemester('sem-1'));
        self::assertSame(PositionsUnavailable::DatabaseFailed, $facade->positions());
        self::assertSame(PositionGroupsUnavailable::DatabaseFailed, self::facade([], [])->positionGroups(), 'Every logged-in user reads the position groups.');
        self::assertSame(JubileesUnavailable::DatabaseFailed, self::facade([], [])->jubilees(), 'Every logged-in user reads the Semesterjubiläen.');
        self::assertSame(PositionsHeldOnFailure::DatabaseFailed, $facade->positionsHeldOn('m-1', '2026-12-22'));
        self::assertSame(PositionHoldersOnUnavailable::DatabaseFailed, $facade->positionHoldersOn('2026-12-22'));
        self::assertSame(PositionsOfMemberUnavailable::DatabaseFailed, $facade->positionsOfMember('m-1'));
        self::assertSame(PositionsOfMemberRefused::UnknownMember, $facade->positionsOfMember('m-hidden'), 'A hidden member is unknown before the database.');
        self::assertSame(SavePositionRefused::DatabaseFailed, $facade->savePosition(null, 'Senior', 'x', true));
        self::assertSame(SavePositionRefused::AbbreviationMissing, $facade->savePosition(null, 'Senior', ' ', true), 'The Kürzel is checked before the database.');
        self::assertSame(ReorderPositionsUnavailable::DatabaseFailed, $facade->reorderPositions(['p-1']));
        self::assertSame(DeletePositionRefused::DatabaseFailed, $facade->deletePosition('p-1'));
        self::assertSame(AddAssignmentRefused::DatabaseFailed, $facade->addAssignment('sem-1', 'p-1', 'm-1'));
        self::assertSame(RemoveAssignmentRefused::DatabaseFailed, $facade->removeAssignment('sem-1', 'p-1', 'm-1'));
        self::assertSame(DischargeRefused::DatabaseFailed, $facade->discharge('sem-1', 'p-1', 'm-1', true));
        self::assertSame(SettingsUnavailable::DatabaseFailed, $facade->settings());
        self::assertSame(SaveSettingsRefused::DatabaseFailed, $facade->saveSettings(28));
        self::assertSame(SaveSettingsRefused::HandoverDaysOutOfRange, $facade->saveSettings(91), 'The period is checked before the database.');
    }

    public function testTheFailuresOfTheMemberDirectoryAreThoseOfTheMemberChoices(): void
    {
        $denied = self::facade(SemestersPermission::cases(), new MembersDenied(true));
        $unavailable = self::facade(SemestersPermission::cases(), MembersUnavailable::Failed);

        $choices = $denied->memberChoices();
        self::assertInstanceOf(MemberChoicesDenied::class, $choices);
        self::assertTrue($choices->principalIsAnonymous);
        self::assertSame(MemberChoicesUnavailable::MembersUnavailable, $unavailable->memberChoices());
        self::assertSame(PositionsOfMemberUnavailable::MembersUnavailable, $unavailable->positionsOfMember('m-1'));
        $search = $denied->searchAssignments(new AssignmentQuery(['Senior']));
        self::assertInstanceOf(SearchAssignmentsDenied::class, $search);
        self::assertTrue($search->principalIsAnonymous);
        self::assertSame(SearchAssignmentsUnavailable::MembersUnavailable, $unavailable->searchAssignments(new AssignmentQuery(['Senior'])));
    }

    /**
     * A facade whose database cannot be reached, for a user with the
     * permissions, and a member directory that answers with the members.
     *
     * @param list<SemestersPermission> $permissions
     * @param array{}|MembersFailure    $members
     */
    private static function facade(array $permissions, array|MembersFailure $members): SemestersFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), array_map(static fn (SemestersPermission $permission): string => $permission->permissionName(), $permissions)));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new SemestersFacade($persistence, $security, new NullLogger(), new readonly class($members) implements MemberDirectory {
            /**
             * @param array{}|MembersFailure $members
             */
            public function __construct(private array|MembersFailure $members) {}

            #[\NoDiscard]
            public function members(): array|MembersFailure
            {
                return $this->members;
            }

            #[\NoDiscard]
            public function memberships(): array|MembershipsFailure
            {
                return $this->members instanceof MembersFailure ? MembershipsUnavailable::Failed : $this->members;
            }

            #[\NoDiscard]
            public function isVisible(string $memberRef): bool|IsVisibleFailure
            {
                return $this->members instanceof MembersFailure ? IsVisibleFailure::Failed : 'm-hidden' !== $memberRef;
            }
        });
    }
}

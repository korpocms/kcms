<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Members\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\Clock;
use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Members\Domain\PublicApi\AccountChoicesDenied;
use Kcms\Features\Members\Domain\PublicApi\AccountChoicesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\AccountMemberFailure;
use Kcms\Features\Members\Domain\PublicApi\AddStatusChangeDenied;
use Kcms\Features\Members\Domain\PublicApi\AddStatusChangeRefused;
use Kcms\Features\Members\Domain\PublicApi\ConfirmAddressDenied;
use Kcms\Features\Members\Domain\PublicApi\ConfirmEmailDenied;
use Kcms\Features\Members\Domain\PublicApi\ContactsDenied;
use Kcms\Features\Members\Domain\PublicApi\ContactsUnavailable;
use Kcms\Features\Members\Domain\PublicApi\CreateMemberDenied;
use Kcms\Features\Members\Domain\PublicApi\CreateMemberRefused;
use Kcms\Features\Members\Domain\PublicApi\CurrentMembersDenied;
use Kcms\Features\Members\Domain\PublicApi\DeleteMemberDenied;
use Kcms\Features\Members\Domain\PublicApi\DeleteMemberRefused;
use Kcms\Features\Members\Domain\PublicApi\DeleteStatusDenied;
use Kcms\Features\Members\Domain\PublicApi\DeleteStatusRefused;
use Kcms\Features\Members\Domain\PublicApi\DirectoryUnavailable;
use Kcms\Features\Members\Domain\PublicApi\LinkAccountDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberFieldsDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberFieldsRefused;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesDenied;
use Kcms\Features\Members\Domain\PublicApi\MemberNamesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\MemberQuery;
use Kcms\Features\Members\Domain\PublicApi\MemberRefused;
use Kcms\Features\Members\Domain\PublicApi\MembersDenied;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Domain\PublicApi\MembersPermission;
use Kcms\Features\Members\Domain\PublicApi\MembersUnavailable;
use Kcms\Features\Members\Domain\PublicApi\RemovePhotoDenied;
use Kcms\Features\Members\Domain\PublicApi\RemoveStatusChangeDenied;
use Kcms\Features\Members\Domain\PublicApi\RemoveStatusChangeRefused;
use Kcms\Features\Members\Domain\PublicApi\ReorderStatusesDenied;
use Kcms\Features\Members\Domain\PublicApi\ReorderStatusesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\SaveDatesDenied;
use Kcms\Features\Members\Domain\PublicApi\SaveDatesRefused;
use Kcms\Features\Members\Domain\PublicApi\SaveMemberDenied;
use Kcms\Features\Members\Domain\PublicApi\SaveMemberFieldsDenied;
use Kcms\Features\Members\Domain\PublicApi\SaveMemberFieldsRefused;
use Kcms\Features\Members\Domain\PublicApi\SaveMemberRefused;
use Kcms\Features\Members\Domain\PublicApi\SavePhotoDenied;
use Kcms\Features\Members\Domain\PublicApi\SaveProfileDenied;
use Kcms\Features\Members\Domain\PublicApi\SaveStatusDenied;
use Kcms\Features\Members\Domain\PublicApi\SaveStatusRefused;
use Kcms\Features\Members\Domain\PublicApi\SearchMembersDenied;
use Kcms\Features\Members\Domain\PublicApi\SearchMembersUnavailable;
use Kcms\Features\Members\Domain\PublicApi\StatusesDenied;
use Kcms\Features\Members\Domain\PublicApi\StatusesUnavailable;
use Kcms\Features\Members\Domain\PublicApi\StatusGroupsDenied;
use Kcms\Features\Members\Domain\PublicApi\StatusGroupsUnavailable;
use Kcms\Features\Members\Domain\PublicApi\UpdateStatusChangeDenied;
use Kcms\Features\Members\Domain\PublicApi\UpdateStatusChangeRefused;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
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
final class MembersFacadeTest extends TestCase
{
    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(MembersFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(MembersFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), []));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
        $clock = new class implements Clock {
            public function now(): \DateTimeImmutable
            {
                return new \DateTimeImmutable('2026-12-22');
            }
        };
        $facade = new MembersFacade($persistence, $clock, $security, new NullLogger());

        self::assertFalse($call($facade));
    }

    /**
     * @return iterable<string, array{\Closure(MembersFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'memberFields' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->memberFields('m-1')) instanceof MemberFieldsDenied ? $denied->principalIsAnonymous : null];

        yield 'saveMemberFields' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->saveMemberFields('m-1', 'kartellverband', [])) instanceof SaveMemberFieldsDenied ? $denied->principalIsAnonymous : null];

        yield 'members' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->members()) instanceof MembersDenied ? $denied->principalIsAnonymous : null];

        yield 'currentMembers' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->currentMembers()) instanceof CurrentMembersDenied ? $denied->principalIsAnonymous : null];

        yield 'saveDates' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->saveDates('m-1', '2026-01-01', null)) instanceof SaveDatesDenied ? $denied->principalIsAnonymous : null];

        yield 'memberNames' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->memberNames()) instanceof MemberNamesDenied ? $denied->principalIsAnonymous : null];

        yield 'accountChoices' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->accountChoices()) instanceof AccountChoicesDenied ? $denied->principalIsAnonymous : null];

        yield 'linkAccount' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->linkAccount('m-1', 'u-1')) instanceof LinkAccountDenied ? $denied->principalIsAnonymous : null];

        yield 'saveProfile' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->saveProfile('m-1', null, null, null, null, null, null, null, [])) instanceof SaveProfileDenied ? $denied->principalIsAnonymous : null];

        yield 'confirmAddress' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->confirmAddress('m-1', 0)) instanceof ConfirmAddressDenied ? $denied->principalIsAnonymous : null];

        yield 'confirmEmail' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->confirmEmail('m-1')) instanceof ConfirmEmailDenied ? $denied->principalIsAnonymous : null];

        yield 'savePhoto' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->savePhoto('m-1', '', '')) instanceof SavePhotoDenied ? $denied->principalIsAnonymous : null];

        yield 'removePhoto' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->removePhoto('m-1')) instanceof RemovePhotoDenied ? $denied->principalIsAnonymous : null];

        yield 'member' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->member('m-1')) instanceof MemberDenied ? $denied->principalIsAnonymous : null];

        yield 'createMember' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->createMember('Max', 'Muster', 's-1', '2026-01-01')) instanceof CreateMemberDenied ? $denied->principalIsAnonymous : null];

        yield 'saveMember' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->saveMember(null, 'Max', 'Muster')) instanceof SaveMemberDenied ? $denied->principalIsAnonymous : null];

        yield 'deleteMember' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->deleteMember('m-1')) instanceof DeleteMemberDenied ? $denied->principalIsAnonymous : null];

        yield 'addStatusChange' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->addStatusChange('m-1', 's-1', '2026-01-01')) instanceof AddStatusChangeDenied ? $denied->principalIsAnonymous : null];

        yield 'updateStatusChange' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->updateStatusChange('m-1', 'c-1', 's-1', '2026-01-01')) instanceof UpdateStatusChangeDenied ? $denied->principalIsAnonymous : null];

        yield 'removeStatusChange' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->removeStatusChange('m-1', 'c-1')) instanceof RemoveStatusChangeDenied ? $denied->principalIsAnonymous : null];

        yield 'statuses' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->statuses()) instanceof StatusesDenied ? $denied->principalIsAnonymous : null];

        yield 'saveStatus' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->saveStatus(null, 'Fux')) instanceof SaveStatusDenied ? $denied->principalIsAnonymous : null];

        yield 'reorderStatuses' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->reorderStatuses(['s-1'])) instanceof ReorderStatusesDenied ? $denied->principalIsAnonymous : null];

        yield 'deleteStatus' => [static fn (MembersFacade $facade): ?bool => ($denied = $facade->deleteStatus('s-1')) instanceof DeleteStatusDenied ? $denied->principalIsAnonymous : null];
    }

    public function testEveryLoggedInUserReadsTheStatusGroups(): void
    {
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
        $user = new Security(new NullLogger());
        $user->authenticate(Principal::user(TestUserReference::of('u-1'), []));
        $visitor = new Security(new NullLogger());
        $visitor->authenticate(Principal::anonymous());

        self::assertSame(StatusGroupsUnavailable::DatabaseFailed, new MembersFacade($persistence, new SystemClock(), $user, new NullLogger())->statusGroups(), 'Past the check, the database fails.');
        $denied = new MembersFacade($persistence, new SystemClock(), $visitor, new NullLogger())->statusGroups();
        self::assertInstanceOf(StatusGroupsDenied::class, $denied);
        self::assertTrue($denied->principalIsAnonymous);
    }

    public function testEveryLoggedInUserSearchesMembers(): void
    {
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
        $user = new Security(new NullLogger());
        $user->authenticate(Principal::user(TestUserReference::of('u-1'), []));
        $visitor = new Security(new NullLogger());
        $visitor->authenticate(Principal::anonymous());

        self::assertSame(SearchMembersUnavailable::DatabaseFailed, new MembersFacade($persistence, new SystemClock(), $user, new NullLogger())->search(new MemberQuery(['Weber'])), 'Past the check, the database fails.');
        $denied = new MembersFacade($persistence, new SystemClock(), $visitor, new NullLogger())->search(new MemberQuery(['Weber']));
        self::assertInstanceOf(SearchMembersDenied::class, $denied);
        self::assertTrue($denied->principalIsAnonymous);
    }

    #[DataProvider('principalsWithoutContacts')]
    public function testContactsNeedTheirOwnPermissionAndLogNoDenial(Principal $principal, bool $isAnonymous): void
    {
        $logger = new RecordingLogger();
        $security = new Security($logger);
        $security->authenticate($principal);
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        $denied = new MembersFacade($persistence, new SystemClock(), $security, $logger)->contacts();

        self::assertInstanceOf(ContactsDenied::class, $denied);
        self::assertSame($isAnonymous, $denied->principalIsAnonymous);
        self::assertSame([], $logger->records, 'Every sync of a revoked device is denied, which is no warning.');
    }

    /**
     * @return iterable<string, array{Principal, bool}>
     */
    public static function principalsWithoutContacts(): iterable
    {
        yield 'a visitor' => [Principal::anonymous(), true];

        yield 'a user without permissions' => [Principal::user(TestUserReference::of('u-1'), []), false];

        yield 'a user who views members' => [Principal::user(TestUserReference::of('u-1'), ['members.view']), false];

        $others = array_filter(MembersPermission::cases(), static fn (MembersPermission $permission): bool => MembersPermission::SyncContacts !== $permission);

        yield 'a user with every other permission' => [Principal::user(TestUserReference::of('u-1'), array_map(static fn (MembersPermission $permission): string => $permission->value, $others)), false];
    }

    public function testNoOtherPermissionIncludesSyncingContacts(): void
    {
        self::assertFalse(MembersPermission::SyncContacts->isAlwaysGranted());
        foreach (MembersPermission::cases() as $permission) {
            self::assertNotContains(MembersPermission::SyncContacts, $permission->implies());
        }
    }

    public function testAnUnreachableDatabaseIsNotADenialOfContacts(): void
    {
        $logger = new RecordingLogger();
        $security = new Security($logger);
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['members.contacts.sync']));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        self::assertSame(ContactsUnavailable::DatabaseFailed, new MembersFacade($persistence, new SystemClock(), $security, $logger)->contacts());
        self::assertSame(['Contacts not read'], $logger->messages());
    }

    public function testAnUnreachableDatabaseIsAFailureOfEveryMethod(): void
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), array_map(static fn (MembersPermission $permission): string => $permission->permissionName(), MembersPermission::cases())));
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);
        $clock = new class implements Clock {
            public function now(): \DateTimeImmutable
            {
                return new \DateTimeImmutable('2026-12-22');
            }
        };
        $facade = new MembersFacade($persistence, $clock, $security, new NullLogger());

        self::assertSame(MembersUnavailable::DatabaseFailed, $facade->members());
        self::assertSame(MemberNamesUnavailable::DatabaseFailed, $facade->memberNames());
        self::assertSame(ContactsUnavailable::DatabaseFailed, $facade->contacts());
        self::assertSame(DirectoryUnavailable::DatabaseFailed, $facade->directory());
        self::assertSame(SearchMembersUnavailable::DatabaseFailed, $facade->search(new MemberQuery()));
        self::assertSame(SaveDatesRefused::DatabaseFailed, $facade->saveDates('m-1', '2026-01-01', null));
        self::assertSame(AccountChoicesUnavailable::DatabaseFailed, $facade->accountChoices());
        self::assertSame(MemberRefused::DatabaseFailed, $facade->member('m-1'));
        self::assertSame(MemberFieldsRefused::DatabaseFailed, $facade->memberFields('m-1'));
        self::assertSame(SaveMemberFieldsRefused::DatabaseFailed, $facade->saveMemberFields('m-1', 'kartellverband', []));
        self::assertSame(AccountMemberFailure::DatabaseFailed, $facade->accountMember('u-1'));
        self::assertSame(CreateMemberRefused::DatabaseFailed, $facade->createMember('Max', 'Muster', 's-1', '2026-01-01'));
        self::assertSame(SaveMemberRefused::DatabaseFailed, $facade->saveMember('m-1', 'Max', 'Muster'));
        self::assertSame(DeleteMemberRefused::DatabaseFailed, $facade->deleteMember('m-1'));
        self::assertSame(AddStatusChangeRefused::DatabaseFailed, $facade->addStatusChange('m-1', 's-1', '2026-01-01'));
        self::assertSame(UpdateStatusChangeRefused::DatabaseFailed, $facade->updateStatusChange('m-1', 'c-1', 's-1', '2026-01-01'));
        self::assertSame(RemoveStatusChangeRefused::DatabaseFailed, $facade->removeStatusChange('m-1', 'c-1'));
        self::assertSame(StatusesUnavailable::DatabaseFailed, $facade->statuses());
        self::assertSame(SaveStatusRefused::DatabaseFailed, $facade->saveStatus(null, 'Fux'));
        self::assertSame(ReorderStatusesUnavailable::DatabaseFailed, $facade->reorderStatuses(['s-1']));
        self::assertSame(DeleteStatusRefused::DatabaseFailed, $facade->deleteStatus('s-1'));
    }
}

<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Chargieren\Domain\PublicApi;

use Kcms\Core\Clock\PublicApi\SystemClock;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Chargieren\Domain\Extensions\DirectoryHost;
use Kcms\Features\Chargieren\Domain\Extensions\DirectoryMember;
use Kcms\Features\Chargieren\Domain\Extensions\HostsFailure;
use Kcms\Features\Chargieren\Domain\Extensions\NamesFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\AddParticipantsDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\AddParticipantsRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\AddParticipantsUnavailable;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenFacade;
use Kcms\Features\Chargieren\Domain\PublicApi\ChargierenPermission;
use Kcms\Features\Chargieren\Domain\PublicApi\ChoicesDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\ChoicesUnavailable;
use Kcms\Features\Chargieren\Domain\PublicApi\ChoicesView;
use Kcms\Features\Chargieren\Domain\PublicApi\DateDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\DateInput;
use Kcms\Features\Chargieren\Domain\PublicApi\DateRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\DateUnavailable;
use Kcms\Features\Chargieren\Domain\PublicApi\DeleteDateDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\DeleteDateUnavailable;
use Kcms\Features\Chargieren\Domain\PublicApi\ForgetMemberDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\ForgetMemberUnavailable;
use Kcms\Features\Chargieren\Domain\PublicApi\HostView;
use Kcms\Features\Chargieren\Domain\PublicApi\IsHostDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\IsHostUnavailable;
use Kcms\Features\Chargieren\Domain\PublicApi\ListDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\ListRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\ListUnavailable;
use Kcms\Features\Chargieren\Domain\PublicApi\MemberView;
use Kcms\Features\Chargieren\Domain\PublicApi\OwnDatesFailure;
use Kcms\Features\Chargieren\Domain\PublicApi\RemoveParticipantDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\RemoveParticipantUnavailable;
use Kcms\Features\Chargieren\Domain\PublicApi\SaveDateDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\SaveDateUnavailable;
use Kcms\Features\Chargieren\Domain\PublicApi\SignOffDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\SignOffRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\SignOffUnavailable;
use Kcms\Features\Chargieren\Domain\PublicApi\SignUpDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\SignUpRefused;
use Kcms\Features\Chargieren\Domain\PublicApi\SignUpUnavailable;
use Kcms\Features\Chargieren\Domain\PublicApi\VisitsDenied;
use Kcms\Features\Chargieren\Domain\PublicApi\VisitsUnavailable;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingLogger;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Chargieren\Fakes\StubDirectories;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17: every method but the own dates is protected,
 * and each refuses a caller without the permission before it touches the
 * database.
 *
 * @internal
 *
 * @coversNothing
 */
final class ChargierenFacadeTest extends TestCase
{
    public function testEveryMethodButTheOwnDatesIsProtected(): void
    {
        $protected = [];
        $unprotected = [];
        foreach (new \ReflectionClass(ChargierenFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if ($method->isConstructor()) {
                continue;
            }
            if ([] === $method->getAttributes(Unprotected::class)) {
                $protected[] = $method->getName();
            } else {
                $unprotected[] = $method->getName();
            }
        }

        self::assertEqualsCanonicalizing(['list', 'date', 'visits', 'isHost', 'signUp', 'signOff', ...array_keys(iterator_to_array(self::managingCalls()))], $protected);
        self::assertSame(['ownDates'], $unprotected);
    }

    public function testListingNeedsThePermissionToSeeAndAValidRange(): void
    {
        self::assertEquals(new ListDenied(false), self::facade([])->list('2027-05-01', '2027-06-01'));
        self::assertEquals(new ListDenied(true), self::facadeFor(new Security(new NullLogger()))->list('2027-05-01', '2027-06-01'));

        $facade = self::facade([ChargierenPermission::View]);
        self::assertSame(ListRefused::InvalidRange, $facade->list('2027-05-02', '2027-05-01'));
        self::assertSame(ListRefused::InvalidRange, $facade->list('2027-01-01', '2028-02-06'), '401 days.');
        self::assertSame(ListUnavailable::DatabaseFailed, $facade->list('2027-01-01', '2028-02-05'), '400 days are allowed.');
    }

    public function testTheOwnDatesNeedThePermissionAndAMemberWithoutALoggedDenial(): void
    {
        $log = new RecordingLogger();
        $member = ['members.member:m-1'];
        $callers = [
            'visitor' => Principal::anonymous([ChargierenPermission::View->permissionName()]),
            'without the permission' => Principal::user(TestUserReference::of('u-1'), [], $member),
            'without a member' => Principal::user(TestUserReference::of('u-1'), [ChargierenPermission::View->permissionName()]),
        ];
        foreach ($callers as $caller => $principal) {
            $security = new Security($log);
            $security->authenticate($principal);

            self::assertSame([], self::facadeFor($security)->ownDates(), $caller);
        }
        self::assertSame([], $log->messages());

        self::assertSame(OwnDatesFailure::DatabaseFailed, self::facade([ChargierenPermission::View], ownMember: 'm-1')->ownDates(), 'A failure is never an empty list.');
    }

    public function testEveryDateIsHiddenFromUsersWithoutThePermission(): void
    {
        self::assertSame(DateRefused::UnknownDate, self::facade([])->date('2027-05-15-125-stiftungsfest'), 'Hidden answers like missing (ADR 039).');
        self::assertEquals(new DateDenied(true), self::facadeFor(new Security(new NullLogger()))->date('2027-05-15-125-stiftungsfest'), 'A visitor is asked to log in.');
        self::assertSame(DateUnavailable::DatabaseFailed, self::facade([ChargierenPermission::View])->date('2027-05-15-125-stiftungsfest'));
    }

    public function testTheVisitsAndTheHostNeedThePermission(): void
    {
        $visitor = self::facadeFor(new Security(new NullLogger()));

        self::assertEquals([new VisitsDenied(false), new IsHostDenied(false)], [self::facade([])->visits('o-1'), self::facade([])->isHost('o-1')]);
        self::assertEquals([new VisitsDenied(true), new IsHostDenied(true)], [$visitor->visits('o-1'), $visitor->isHost('o-1')]);
        self::assertSame(VisitsUnavailable::DatabaseFailed, self::facade([ChargierenPermission::View])->visits('o-1'));
        self::assertSame(IsHostUnavailable::DatabaseFailed, self::facade([ChargierenPermission::View])->isHost('o-1'));
    }

    /**
     * @param \Closure(ChargierenFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('managingCalls')]
    public function testChangingNeedsThePermissionToManage(\Closure $call): void
    {
        self::assertFalse($call(self::facade([])));
        self::assertFalse($call(self::facade([ChargierenPermission::View])), 'Seeing does not allow changes.');
        self::assertTrue($call(self::facadeFor(new Security(new NullLogger()))));
    }

    /**
     * @return iterable<string, array{\Closure(ChargierenFacade): ?bool}>
     */
    public static function managingCalls(): iterable
    {
        yield 'save' => [static fn (ChargierenFacade $facade): ?bool => ($denied = $facade->save(self::input())) instanceof SaveDateDenied ? $denied->principalIsAnonymous : null];

        yield 'delete' => [static fn (ChargierenFacade $facade): ?bool => ($denied = $facade->delete('d-1')) instanceof DeleteDateDenied ? $denied->principalIsAnonymous : null];

        yield 'addParticipants' => [static fn (ChargierenFacade $facade): ?bool => ($denied = $facade->addParticipants('d-1', ['m-1'])) instanceof AddParticipantsDenied ? $denied->principalIsAnonymous : null];

        yield 'removeParticipant' => [static fn (ChargierenFacade $facade): ?bool => ($denied = $facade->removeParticipant('d-1', 'm-1')) instanceof RemoveParticipantDenied ? $denied->principalIsAnonymous : null];

        yield 'forgetMember' => [static fn (ChargierenFacade $facade): ?bool => ($denied = $facade->forgetMember('m-1')) instanceof ForgetMemberDenied ? $denied->principalIsAnonymous : null];

        yield 'choices' => [static fn (ChargierenFacade $facade): ?bool => ($denied = $facade->choices()) instanceof ChoicesDenied ? $denied->principalIsAnonymous : null];
    }

    public function testChangingNeedsTheDatabaseAfterThePermission(): void
    {
        $facade = self::facade([ChargierenPermission::View, ChargierenPermission::Manage]);

        self::assertSame(SaveDateUnavailable::DatabaseFailed, $facade->save(self::input()));
        self::assertSame(DeleteDateUnavailable::DatabaseFailed, $facade->delete('d-1'));
        self::assertSame(RemoveParticipantUnavailable::DatabaseFailed, $facade->removeParticipant('d-1', 'm-1'));
        self::assertSame(ForgetMemberUnavailable::DatabaseFailed, $facade->forgetMember('m-1'));
    }

    public function testSigningUpAndOffHideTheDateAndNeedAMember(): void
    {
        $anonymous = self::facadeFor(new Security(new NullLogger()));
        self::assertEquals(new SignUpDenied(true), $anonymous->signUp('d-1'));
        self::assertEquals(new SignOffDenied(true), $anonymous->signOff('d-1'));

        $hidden = self::facade([], ownMember: 'm-1');
        self::assertSame(SignUpRefused::UnknownDate, $hidden->signUp('d-1'), 'Hidden answers like missing (ADR 039).');
        self::assertSame(SignOffRefused::UnknownDate, $hidden->signOff('d-1'));

        $memberless = self::facade([ChargierenPermission::View]);
        self::assertSame(SignUpRefused::NoMember, $memberless->signUp('d-1'));
        self::assertSame(SignOffRefused::NoMember, $memberless->signOff('d-1'));

        $member = self::facade([ChargierenPermission::View], ownMember: 'm-1');
        self::assertSame(SignUpUnavailable::DatabaseFailed, $member->signUp('d-1'));
        self::assertSame(SignOffUnavailable::DatabaseFailed, $member->signOff('d-1'));
    }

    public function testOnlyCurrentMembersCanBeAdded(): void
    {
        $directories = new StubDirectories();
        $directories->members = [new DirectoryMember('m-1', 'Anton Alt', true), new DirectoryMember('m-2', 'Bernd Bursch', false)];
        $facade = self::facade([ChargierenPermission::View, ChargierenPermission::Manage], $directories);

        self::assertSame(AddParticipantsRefused::UnknownMember, $facade->addParticipants('d-1', ['m-2', 'm-1']), 'Who left cannot be added.');
        self::assertSame(AddParticipantsRefused::UnknownMember, $facade->addParticipants('d-1', ['m-2', 'm-9']));
        self::assertSame(AddParticipantsUnavailable::DatabaseFailed, $facade->addParticipants('d-1', ['m-2']));
        $directories->members = NamesFailure::Failed;
        self::assertSame(AddParticipantsUnavailable::MembersUnavailable, $facade->addParticipants('d-1', ['m-2']));
    }

    public function testSavingAHostNeedsTheRegister(): void
    {
        $directories = new StubDirectories();
        $directories->hosts = HostsFailure::Failed;

        self::assertSame(SaveDateUnavailable::HostsUnavailable, self::facade([ChargierenPermission::View, ChargierenPermission::Manage], $directories)->save(self::input('o-1')));
    }

    public function testTheChoicesLeaveOutFormerMembers(): void
    {
        $directories = new StubDirectories();
        $directories->hosts = [new DirectoryHost('o-1', 'KStV Askania-Burgundia Bonn')];
        $directories->members = [new DirectoryMember('m-1', 'Anton Alt', true), new DirectoryMember('m-2', 'Bernd Bursch', false)];
        $facade = self::facade([ChargierenPermission::View, ChargierenPermission::Manage], $directories);

        self::assertEquals(new ChoicesView([new HostView('o-1', 'KStV Askania-Burgundia Bonn')], [new MemberView('m-2', 'Bernd Bursch')]), $facade->choices());
        $directories->members = NamesFailure::Failed;
        self::assertSame(ChoicesUnavailable::MembersUnavailable, $facade->choices());
        $directories->hosts = HostsFailure::Failed;
        self::assertSame(ChoicesUnavailable::HostsUnavailable, $facade->choices());
    }

    private static function input(?string $hostId = null): DateInput
    {
        return new DateInput(null, '125. Stiftungsfest', new \DateTimeImmutable('2027-05-15 17:00:00', new \DateTimeZone('UTC')), false, '', '', $hostId, false);
    }

    /**
     * A facade whose database cannot be reached, for a user with the
     * permissions.
     *
     * @param list<ChargierenPermission> $permissions
     */
    private static function facade(array $permissions, StubDirectories $directories = new StubDirectories(), ?string $ownMember = null): ChargierenFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), array_map(static fn (ChargierenPermission $permission): string => $permission->permissionName(), $permissions), null === $ownMember ? [] : ['members.member:'.$ownMember]));

        return self::facadeFor($security, $directories);
    }

    private static function facadeFor(Security $security, StubDirectories $directories = new StubDirectories()): ChargierenFacade
    {
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new ChargierenFacade($persistence, new SystemClock(), $security, new NullLogger(), $directories, $directories);
    }
}

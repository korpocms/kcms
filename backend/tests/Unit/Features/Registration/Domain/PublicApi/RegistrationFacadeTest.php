<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Registration\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Registration\Domain\Extensions\AccountCreator;
use Kcms\Features\Registration\Domain\Extensions\CreateMemberFailure;
use Kcms\Features\Registration\Domain\Extensions\InvitationProblem;
use Kcms\Features\Registration\Domain\Extensions\Invitations;
use Kcms\Features\Registration\Domain\Extensions\InviteFailure;
use Kcms\Features\Registration\Domain\Extensions\LinkMemberFailure;
use Kcms\Features\Registration\Domain\Extensions\MailAvailability;
use Kcms\Features\Registration\Domain\Extensions\Memberships;
use Kcms\Features\Registration\Domain\Extensions\MembersUnavailable;
use Kcms\Features\Registration\Domain\Extensions\StatusesUnavailable;
use Kcms\Features\Registration\Domain\PublicApi\ArchiveDenied;
use Kcms\Features\Registration\Domain\PublicApi\ArchiveRefused;
use Kcms\Features\Registration\Domain\PublicApi\CreateDenied;
use Kcms\Features\Registration\Domain\PublicApi\CreateRefused;
use Kcms\Features\Registration\Domain\PublicApi\InvitationMail;
use Kcms\Features\Registration\Domain\PublicApi\InvitationMailFailure;
use Kcms\Features\Registration\Domain\PublicApi\InvitationProblem as PublicInvitationProblem;
use Kcms\Features\Registration\Domain\PublicApi\MemberChoicesDenied;
use Kcms\Features\Registration\Domain\PublicApi\MemberChoicesUnavailable;
use Kcms\Features\Registration\Domain\PublicApi\StatusChoicesDenied;
use Kcms\Features\Registration\Domain\PublicApi\StatusChoicesUnavailable;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationFacade;
use Kcms\Features\Registration\Domain\PublicApi\RegistrationPermission;
use Kcms\Features\Registration\Domain\PublicApi\RequestsDenied;
use Kcms\Features\Registration\Domain\PublicApi\RequestsUnavailable;
use Kcms\Features\Registration\Domain\PublicApi\RestoreDenied;
use Kcms\Features\Registration\Domain\PublicApi\RestoreRefused;
use Kcms\Features\Registration\Domain\PublicApi\SubmitDenied;
use Kcms\Features\Registration\Domain\PublicApi\SubmitRefused;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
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
final class RegistrationFacadeTest extends TestCase
{
    public function testEveryMethodIsProtected(): void
    {
        $methods = [];
        foreach (new \ReflectionClass(RegistrationFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if (!$method->isConstructor() && [] === $method->getAttributes(Unprotected::class)) {
                $methods[] = $method->getName();
            }
        }

        self::assertSame(array_keys(iterator_to_array(self::protectedCalls())), $methods);
    }

    /**
     * @param \Closure(RegistrationFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade([])));
    }

    /**
     * @return iterable<string, array{\Closure(RegistrationFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'submit' => [static fn (RegistrationFacade $facade): ?bool => ($denied = $facade->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', '')) instanceof SubmitDenied ? $denied->principalIsAnonymous : null];

        yield 'requests' => [static fn (RegistrationFacade $facade): ?bool => ($denied = $facade->requests()) instanceof RequestsDenied ? $denied->principalIsAnonymous : null];

        yield 'create' => [static fn (RegistrationFacade $facade): ?bool => ($denied = $facade->create('r-1', null, 's-1', '2026-01-01')) instanceof CreateDenied ? $denied->principalIsAnonymous : null];

        yield 'invitationMail' => [static fn (RegistrationFacade $facade): ?bool => ($denied = $facade->invitationMail()) instanceof InvitationMailFailure ? $denied->principalIsAnonymous : null];

        yield 'statusChoices' => [static fn (RegistrationFacade $facade): ?bool => ($denied = $facade->statusChoices()) instanceof StatusChoicesDenied ? $denied->principalIsAnonymous : null];

        yield 'memberChoices' => [static fn (RegistrationFacade $facade): ?bool => ($denied = $facade->memberChoices()) instanceof MemberChoicesDenied ? $denied->principalIsAnonymous : null];

        yield 'archive' => [static fn (RegistrationFacade $facade): ?bool => ($denied = $facade->archive('r-1')) instanceof ArchiveDenied ? $denied->principalIsAnonymous : null];

        yield 'restore' => [static fn (RegistrationFacade $facade): ?bool => ($denied = $facade->restore('r-1')) instanceof RestoreDenied ? $denied->principalIsAnonymous : null];
    }

    public function testAnUnreachableDatabaseIsAFailure(): void
    {
        $facade = self::facade([RegistrationPermission::Submit->value, RegistrationPermission::Manage->value]);

        self::assertSame(SubmitRefused::DatabaseFailed, $facade->submit('ben@verein.example', 'Ben', 'Berg', '2004-05-06', ''));
        self::assertSame(SubmitRefused::InvalidData, $facade->submit('not-an-address', 'Ben', 'Berg', '2004-05-06', ''));
        self::assertSame(RequestsUnavailable::DatabaseFailed, $facade->requests());
        self::assertSame(RequestsUnavailable::DatabaseFailed, $facade->requests(true));
        self::assertSame(CreateRefused::DatabaseFailed, $facade->create('r-1', null, 's-1', '2026-01-01'));
        self::assertSame(ArchiveRefused::DatabaseFailed, $facade->archive('r-1'));
        self::assertSame(RestoreRefused::DatabaseFailed, $facade->restore('r-1'));
        self::assertSame(MemberChoicesUnavailable::MembersUnavailable, $facade->memberChoices());
        self::assertSame(StatusChoicesUnavailable::MembersUnavailable, $facade->statusChoices());
    }

    public function testTheInvitationMailSaysWhyItIsUnavailable(): void
    {
        self::assertEquals(new InvitationMail(PublicInvitationProblem::MainAddressMissing), self::facade([RegistrationPermission::Manage->value])->invitationMail());
    }

    /**
     * @param list<string> $permissions
     */
    private static function facade(array $permissions): RegistrationFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), $permissions));
        $accounts = new class implements AccountCreator {
            public function createAccount(string $email, string $displayName): string
            {
                return 'u-1';
            }
        };
        $members = new class implements Memberships {
            public function members(): MembersUnavailable
            {
                return MembersUnavailable::Failed;
            }

            public function statuses(): StatusesUnavailable
            {
                return StatusesUnavailable::Failed;
            }

            public function createMember(string $firstName, string $lastName, string $statusId, string $since, string $accountId): ?CreateMemberFailure
            {
                return null;
            }

            public function linkMember(string $memberId, string $accountId): ?LinkMemberFailure
            {
                return null;
            }
        };
        $invitations = new class implements Invitations {
            public function invite(string $accountId): InviteFailure
            {
                return InviteFailure::Failed;
            }

            public function availability(): MailAvailability
            {
                return new MailAvailability(InvitationProblem::MainAddressMissing);
            }
        };
        $persistence = new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true);

        return new RegistrationFacade($persistence, new FrozenClock(), $security, new NullLogger(), $accounts, $members, $invitations);
    }
}

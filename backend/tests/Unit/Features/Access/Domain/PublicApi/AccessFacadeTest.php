<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\PublicApi;

use Kcms\Core\Configuration\PublicApi\ConfigurationStore;
use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Access\Domain\PublicApi\AccessFacade;
use Kcms\Features\Access\Domain\PublicApi\AccountSummariesDenied;
use Kcms\Features\Access\Domain\PublicApi\CreateDeviceFailure;
use Kcms\Features\Access\Domain\PublicApi\CreateUserDenied;
use Kcms\Features\Access\Domain\PublicApi\CurrentSession;
use Kcms\Features\Access\Domain\PublicApi\DevicePrincipalFailure;
use Kcms\Features\Access\Domain\PublicApi\DevicesFailure;
use Kcms\Features\Access\Domain\PublicApi\DisplayNamesFailure;
use Kcms\Features\Access\Domain\PublicApi\GroupPermissionsDenied;
use Kcms\Features\Access\Domain\PublicApi\IssuePasswordLinkDenied;
use Kcms\Features\Access\Domain\PublicApi\LinkDelivery;
use Kcms\Features\Access\Domain\PublicApi\LinkMailAvailabilityFailure;
use Kcms\Features\Access\Domain\PublicApi\LoginAddressesDenied;
use Kcms\Features\Access\Domain\PublicApi\RevokeDeviceFailure;
use Kcms\Features\Access\Domain\PublicApi\SendInvitationDenied;
use Kcms\Features\Access\Domain\PublicApi\SetAdministratorDenied;
use Kcms\Features\Access\Domain\PublicApi\SetBlockedDenied;
use Kcms\Features\Access\Domain\PublicApi\SetGroupPermissionsDenied;
use Kcms\Features\Access\Domain\PublicApi\UsersDenied;
use Kcms\Tests\Unit\Core\Configuration\ConfigurationFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\MailFixtures;
use Kcms\Tests\Unit\Core\Mail\Fixtures\RecordingTransport;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
use Kcms\Tests\Unit\Features\Access\Fakes\FixedParallelRequestLimit;
use Kcms\Tests\Unit\Features\Access\Fakes\FrozenClock;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;
use Psr\Log\NullLogger;

/**
 * The facade test of ARCH-17. Every protected method is called without its
 * permission and must return its denied failure. Login, logout, and
 * the session are public, and the first administrator is guarded by "no
 * user exists". This test pins both lists, so a new method gets a
 * permission test or a reviewed #[Unprotected].
 *
 * @internal
 *
 * @coversNothing
 */
final class AccessFacadeTest extends TestCase
{
    public function testOnlyTheReviewedMethodsAreUnprotected(): void
    {
        $unprotected = [];
        $protected = [];
        foreach (new \ReflectionClass(AccessFacade::class)->getMethods(\ReflectionMethod::IS_PUBLIC) as $method) {
            if ($method->isConstructor()) {
                continue;
            }
            if ([] === $method->getAttributes(Unprotected::class)) {
                $protected[] = $method->getName();
            } else {
                $unprotected[] = $method->getName();
            }
        }

        self::assertSame(['expiringTables', 'resolvePrincipal', 'accountPrincipal', 'devicePrincipal', 'devices', 'createDevice', 'revokeDevice', 'needsMember', 'isAdministrator', 'login', 'logout', 'currentSession', 'requestPasswordReset', 'inspectPasswordLink', 'usePasswordLink', 'createFirstAdministrator', 'displayNames'], $unprotected);
        self::assertSame(['users', 'accountSummaries', 'loginAddresses', 'createUser', 'linkMailAvailability', 'issuePasswordLink', 'sendInvitation', 'setAdministrator', 'setBlocked', 'groupPermissions', 'setGroupPermissions'], $protected, 'Add a test that calls the new method without its permission and expects its denied failure.');
    }

    public function testDisplayNamesFailWithoutTheDatabase(): void
    {
        self::assertSame(DisplayNamesFailure::DatabaseFailed, self::facade()->displayNames(['u-1']));
    }

    public function testAVisitorDoesNotLearnTheLimitOfTheHost(): void
    {
        $session = self::facade(Principal::anonymous(), new FixedParallelRequestLimit(5))->currentSession();

        self::assertInstanceOf(CurrentSession::class, $session);
        self::assertNull($session->user);
        self::assertSame(2, $session->parallelRequests);
    }

    public function testDevicesNeedALogin(): void
    {
        $visitor = self::facade(Principal::anonymous());

        self::assertSame(DevicesFailure::NotLoggedIn, $visitor->devices());
        self::assertSame(CreateDeviceFailure::NotLoggedIn, $visitor->createDevice('iPhone'));
        self::assertSame(RevokeDeviceFailure::NotLoggedIn, $visitor->revokeDevice('d-1'));
    }

    public function testDevicesNeedNoPermissionButTheDatabase(): void
    {
        self::assertSame(DevicesFailure::DatabaseFailed, self::facade()->devices());
        self::assertSame(CreateDeviceFailure::DatabaseFailed, self::facade()->createDevice('iPhone'));
        self::assertSame(RevokeDeviceFailure::DatabaseFailed, self::facade()->revokeDevice('d-1'));
        self::assertSame(DevicePrincipalFailure::DatabaseFailed, self::facade()->devicePrincipal('0123-4567-89ab-cdef-ghjk-mnpq'));
    }

    /**
     * @param \Closure(AccessFacade): ?bool $call whether the denied principal is anonymous, null without a denied failure
     */
    #[DataProvider('protectedCalls')]
    public function testProtectedMethodsNeedTheirPermission(\Closure $call): void
    {
        self::assertFalse($call(self::facade()));
    }

    /**
     * @return iterable<string, array{\Closure(AccessFacade): ?bool}>
     */
    public static function protectedCalls(): iterable
    {
        yield 'users' => [static fn (AccessFacade $access): ?bool => ($denied = $access->users()) instanceof UsersDenied ? $denied->principalIsAnonymous : null];

        yield 'accountSummaries' => [static fn (AccessFacade $access): ?bool => ($denied = $access->accountSummaries()) instanceof AccountSummariesDenied ? $denied->principalIsAnonymous : null];

        yield 'loginAddresses' => [static fn (AccessFacade $access): ?bool => ($denied = $access->loginAddresses(['u-1'])) instanceof LoginAddressesDenied ? $denied->principalIsAnonymous : null];

        yield 'createUser' => [static fn (AccessFacade $access): ?bool => ($denied = $access->createUser('ben@verein.example', 'Ben Berg')) instanceof CreateUserDenied ? $denied->principalIsAnonymous : null];

        yield 'issuePasswordLink' => [static fn (AccessFacade $access): ?bool => ($denied = $access->issuePasswordLink('u-1', LinkDelivery::Show)) instanceof IssuePasswordLinkDenied ? $denied->principalIsAnonymous : null];

        yield 'linkMailAvailability' => [static fn (AccessFacade $access): ?bool => ($denied = $access->linkMailAvailability()) instanceof LinkMailAvailabilityFailure ? $denied->principalIsAnonymous : null];

        yield 'sendInvitation' => [static fn (AccessFacade $access): ?bool => ($denied = $access->sendInvitation('u-1')) instanceof SendInvitationDenied ? $denied->principalIsAnonymous : null];

        yield 'setAdministrator' => [static fn (AccessFacade $access): ?bool => ($denied = $access->setAdministrator('u-1', true)) instanceof SetAdministratorDenied ? $denied->principalIsAnonymous : null];

        yield 'setBlocked' => [static fn (AccessFacade $access): ?bool => ($denied = $access->setBlocked('u-1', true)) instanceof SetBlockedDenied ? $denied->principalIsAnonymous : null];

        yield 'groupPermissions' => [static fn (AccessFacade $access): ?bool => ($denied = $access->groupPermissions('semesters.position:p-1')) instanceof GroupPermissionsDenied ? $denied->principalIsAnonymous : null];

        yield 'setGroupPermissions' => [static fn (AccessFacade $access): ?bool => ($denied = $access->setGroupPermissions('semesters.position:p-1', [])) instanceof SetGroupPermissionsDenied ? $denied->principalIsAnonymous : null];
    }

    /**
     * A facade whose caller holds no permission, by default a user, on a
     * database that cannot be reached.
     */
    private static function facade(?Principal $caller = null, FixedParallelRequestLimit $limit = new FixedParallelRequestLimit()): AccessFacade
    {
        $security = new Security(new NullLogger());
        $security->authenticate($caller ?? Principal::user(TestUserReference::of('u-2'), []));
        $paths = ConfigurationFixtures::paths('/code', sys_get_temp_dir().'/kcms-access-facade', 'test');
        $configuration = new InstallationConfiguration($paths, new ConfigurationStore($paths->configDirectory()));

        return new AccessFacade(new Persistence(ConfigurationFixtures::database('db.invalid', 3306, 'kcms', 'kcms', ''), sys_get_temp_dir(), true), new FrozenClock(), $security, new NullLogger(), $configuration, MailFixtures::mailer($paths, new RecordingTransport()), [], [], $limit);
    }
}

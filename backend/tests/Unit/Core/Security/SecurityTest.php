<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Security;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Group;
use Kcms\Core\Security\PublicApi\ParseUserReferenceFailure;
use Kcms\Core\Security\PublicApi\Permission;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\RequireFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Core\Security\PublicApi\UserReference;
use PHPUnit\Framework\TestCase;
use Psr\Log\AbstractLogger;

/**
 * @internal
 *
 * @coversNothing
 */
final class SecurityTest extends TestCase
{
    public function testAHeldPermissionPasses(): void
    {
        $security = new Security(new SecurityLog());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['members.edit']));

        self::assertNull($security->require(TestPermission::Edit));
    }

    public function testAMissingPermissionFailsAndIsLoggedWithTheUserReferenceOnly(): void
    {
        $logger = new SecurityLog();
        $security = new Security($logger);
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['members.view']));

        $failure = $security->require(TestPermission::Edit);

        self::assertEquals(new RequireFailure(TestPermission::Edit, false), $failure);
        self::assertSame([['warning', 'Permission denied', ['permission' => 'members.edit', 'user' => 'u-1']]], $logger->records);
    }

    public function testTheCheckFailsForAnAnonymousPrincipalBeforeAuthentication(): void
    {
        $security = new Security(new SecurityLog());

        self::assertEquals(new RequireFailure(TestPermission::Edit, true), $security->require(TestPermission::Edit));
    }

    public function testThePrincipalIsSetOnlyOnce(): void
    {
        $security = new Security(new SecurityLog());
        $security->authenticate(Principal::anonymous(['members.applications.submit']));

        $this->expectException(Unrecoverable::class);

        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['members.edit']));
    }

    public function testPermissionNamesAreASortedSet(): void
    {
        $principal = Principal::anonymous(['b', 'a', 'b']);

        self::assertSame(['a', 'b'], $principal->permissionNames);
        self::assertTrue($principal->isAnonymous());
    }

    public function testPrincipalsBelongToTheirGroupsOnly(): void
    {
        $group = new class implements Group {
            public function groupReference(): string
            {
                return 'semesters.position:p-1';
            }
        };

        self::assertTrue(Principal::user(TestUserReference::of('u-1'), [], ['semesters.position:p-1'])->belongsTo($group));
        self::assertFalse(Principal::user(TestUserReference::of('u-1'), [])->belongsTo($group));
        self::assertSame([], Principal::anonymous()->groupReferences);
    }

    public function testDelegationLendsPermissionsForTheCallOnly(): void
    {
        $logger = new SecurityLog();
        $security = new Security($logger);
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['members.view'], ['members.status:s-1']));

        $held = $security->delegate(TestPermission::View, [TestPermission::Edit, TestPermission::Create], static function () use ($security): array {
            self::assertNull($security->require(TestPermission::Edit));

            return $security->principal()->permissionNames;
        });

        self::assertSame(['members.create', 'members.edit', 'members.view'], $held);
        self::assertSame(['members.view'], $security->principal()->permissionNames);
        self::assertSame(['members.status:s-1'], $security->principal()->groupReferences);
        self::assertSame([['info', 'Permissions delegated', ['requires' => 'members.view', 'grants' => ['members.edit', 'members.create'], 'user' => 'u-1']]], $logger->records);
    }

    public function testDelegationLendsWhatTheGrantsImply(): void
    {
        $logger = new SecurityLog();
        $security = new Security($logger);
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['members.create']));

        $held = $security->delegate(TestPermission::Create, [TestPermission::Manage], static fn (): array => $security->principal()->permissionNames);

        self::assertSame(['members.create', 'members.edit', 'members.manage', 'members.view'], $held);
        self::assertSame(['members.manage', 'members.view', 'members.edit'], $logger->records[0][2]['grants']);
    }

    public function testDelegationEndsWhenTheCallThrows(): void
    {
        $security = new Security(new SecurityLog());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['members.view']));

        try {
            (void) $security->delegate(TestPermission::View, [TestPermission::Edit], static fn (): never => throw new \RuntimeException('step failed'));
        } catch (\RuntimeException $failure) {
            self::assertSame('step failed', $failure->getMessage());
        }

        self::assertSame(['members.view'], $security->principal()->permissionNames);
    }

    public function testAStepThatIsNotLentFails(): void
    {
        $security = new Security(new SecurityLog());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['members.view']));

        $failure = $security->delegate(TestPermission::View, [TestPermission::Edit], static fn (): ?RequireFailure => $security->require(TestPermission::Create));

        self::assertEquals(new RequireFailure(TestPermission::Create, false), $failure);
    }

    public function testDelegationNeedsTheRequiredPermission(): void
    {
        $security = new Security(new SecurityLog());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), []));
        $called = false;

        $failure = $security->delegate(TestPermission::View, [TestPermission::Edit], static function () use (&$called): void { $called = true; });

        self::assertEquals(new DelegateFailure(TestPermission::View, false), $failure);
        self::assertFalse($called);
    }

    public function testPermissionsReservedForAdministratorsAreNeverLent(): void
    {
        $security = new Security(new SecurityLog());
        $security->authenticate(Principal::user(TestUserReference::of('u-1'), ['members.view']));

        $this->expectException(Unrecoverable::class);

        (void) $security->delegate(TestPermission::View, [TestPermission::ManageUsers], static fn (): null => null);
    }

    public function testUserReferencesAreOpaqueComparableValues(): void
    {
        self::assertTrue(TestUserReference::of('u-1')->equals(TestUserReference::of('u-1')));
        self::assertFalse(TestUserReference::of('u-1')->equals(TestUserReference::of('u-2')));
        self::assertSame('a.B_9-z', TestUserReference::of('a.B_9-z')->value);
    }

    public function testMalformedUserReferencesAreRejected(): void
    {
        foreach (['', str_repeat('a', 65), 'u 1', 'u/1'] as $value) {
            self::assertSame(ParseUserReferenceFailure::Malformed, UserReference::parse($value), $value);
        }
        self::assertInstanceOf(UserReference::class, UserReference::parse(str_repeat('a', 64)));
    }
}

enum TestPermission: string implements Permission
{
    case View = 'members.view';
    case Edit = 'members.edit';
    case Create = 'members.create';
    case ManageUsers = 'access.users.manage';
    case Manage = 'members.manage';

    public function permissionName(): string
    {
        return $this->value;
    }

    public function label(): string
    {
        return $this->name;
    }

    public function description(): string
    {
        return $this->name;
    }

    public function isAdminOnly(): bool
    {
        return self::ManageUsers === $this;
    }

    public function implies(): array
    {
        return self::Manage === $this ? [self::View, self::Edit] : [];
    }
}

final class SecurityLog extends AbstractLogger
{
    /** @var list<array{mixed, string, array<mixed>}> */
    public array $records = [];

    /**
     * @param array<mixed> $context
     */
    public function log(mixed $level, string|\Stringable $message, array $context = []): void
    {
        $this->records[] = [$level, (string) $message, $context];
    }
}

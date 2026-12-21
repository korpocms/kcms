<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Security;

use Kcms\Core\Security\PublicApi\AuthorizationFailed;
use Kcms\Core\Security\PublicApi\Group;
use Kcms\Core\Security\PublicApi\Permission;
use Kcms\Core\Security\PublicApi\Principal;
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
        $security->authenticate(Principal::user(new UserReference('u-1'), ['members.edit']));

        $security->require(TestPermission::Edit);

        $this->expectNotToPerformAssertions();
    }

    public function testAMissingPermissionFailsAndIsLoggedWithTheUserReferenceOnly(): void
    {
        $logger = new SecurityLog();
        $security = new Security($logger);
        $security->authenticate(Principal::user(new UserReference('u-1'), ['members.view']));

        try {
            $security->require(TestPermission::Edit);
            self::fail('The check passed.');
        } catch (AuthorizationFailed $failure) {
            self::assertFalse($failure->principalIsAnonymous);
            self::assertSame('members.edit', $failure->permissionName);
        }
        self::assertSame([['warning', 'Permission denied', ['permission' => 'members.edit', 'user' => 'u-1']]], $logger->records);
    }

    public function testTheCheckFailsForAnAnonymousPrincipalBeforeAuthentication(): void
    {
        $security = new Security(new SecurityLog());

        try {
            $security->require(TestPermission::Edit);
            self::fail('The check passed.');
        } catch (AuthorizationFailed $failure) {
            self::assertTrue($failure->principalIsAnonymous);
        }
    }

    public function testThePrincipalIsSetOnlyOnce(): void
    {
        $security = new Security(new SecurityLog());
        $security->authenticate(Principal::anonymous(['members.applications.submit']));

        $this->expectException(\LogicException::class);

        $security->authenticate(Principal::user(new UserReference('u-1'), ['members.edit']));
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

        self::assertTrue(Principal::user(new UserReference('u-1'), [], ['semesters.position:p-1'])->belongsTo($group));
        self::assertFalse(Principal::user(new UserReference('u-1'), [])->belongsTo($group));
        self::assertSame([], Principal::anonymous()->groupReferences);
    }

    public function testUserReferencesAreOpaqueComparableValues(): void
    {
        self::assertTrue(new UserReference('u-1')->equals(new UserReference('u-1')));
        self::assertFalse(new UserReference('u-1')->equals(new UserReference('u-2')));

        $this->expectException(\InvalidArgumentException::class);

        new UserReference('');
    }
}

enum TestPermission: string implements Permission
{
    case Edit = 'members.edit';

    public function permissionName(): string
    {
        return $this->value;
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

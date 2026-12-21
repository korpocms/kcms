<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Extensions\NamedGroup;
use Kcms\Features\Access\Domain\Extensions\PermissionSource;
use Kcms\Features\Access\Domain\Extensions\SourceGrants;
use Kcms\Features\Access\Domain\Internal\PrincipalFactory;
use Kcms\Features\Access\Domain\Model\User;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PrincipalFactoryTest extends TestCase
{
    private const array REGISTERED = ['access.applications.submit', 'access.users.manage', 'members.edit', 'gallery.upload'];

    private PrincipalFactory $factory;

    protected function setUp(): void
    {
        $this->factory = new PrincipalFactory(self::REGISTERED, ['access.applications.submit']);
    }

    public function testVisitorsHoldTheAlwaysGrantedPermissions(): void
    {
        $principal = $this->factory->visitor();

        self::assertTrue($principal->isAnonymous());
        self::assertSame(['access.applications.submit'], $principal->permissionNames);
    }

    public function testUsersHoldTheAlwaysGrantedPermissions(): void
    {
        $principal = $this->factory->user(self::user(null));

        self::assertSame('u-1', $principal->user?->value);
        self::assertSame(['access.applications.submit'], $principal->permissionNames);
    }

    public function testAdministratorsHoldEveryRegisteredPermission(): void
    {
        $principal = $this->factory->user(self::user(new \DateTimeImmutable()));

        self::assertSame(['access.applications.submit', 'access.users.manage', 'gallery.upload', 'members.edit'], $principal->permissionNames);
    }

    public function testUsersAddWhatTheSourcesGrant(): void
    {
        $factory = new PrincipalFactory(self::REGISTERED, ['access.applications.submit'], [
            self::source(new SourceGrants(['members.edit', 'removed.plugin'], [new NamedGroup('semesters.position:1', 'Senior', 'Charge oder Amt')])),
            self::source(new SourceGrants(['members.edit'], [new NamedGroup('members.status:2', 'aktiv', 'Status'), new NamedGroup('semesters.position:1', 'Senior', 'Charge oder Amt')])),
        ]);
        $user = self::user(null);

        $grants = $factory->grants($user);
        $principal = $factory->principal($user, $grants);

        self::assertSame(['aktiv', 'Senior'], array_map(static fn (NamedGroup $group): string => $group->displayName, $grants->groups));
        self::assertSame(['access.applications.submit', 'members.edit'], $principal->permissionNames);
        self::assertSame(['members.status:2', 'semesters.position:1'], $principal->groupReferences);
    }

    private static function source(SourceGrants $grants): PermissionSource
    {
        return new readonly class($grants) implements PermissionSource {
            public function __construct(private SourceGrants $grants) {}

            public function grantsFor(string $userId): SourceGrants
            {
                return $this->grants;
            }
        };
    }

    private static function user(?\DateTimeImmutable $adminAt): User
    {
        return new User('u-1', 'anna@verein.example', 'Anna', null, null, $adminAt, new \DateTimeImmutable());
    }
}

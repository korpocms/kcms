<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\PrincipalFactory;
use Kcms\Features\Access\Domain\Model\BuiltinRole;
use Kcms\Features\Access\Domain\Model\Role;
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

    private Role $visitor;

    protected function setUp(): void
    {
        $this->factory = new PrincipalFactory(self::REGISTERED, ['access.applications.submit', 'gallery.upload']);
        $this->visitor = new Role('r-visitor', 'Visitor', BuiltinRole::Visitor, ['access.applications.submit', 'members.edit', 'removed-plugin.view']);
    }

    public function testVisitorsHoldOnlyRegisteredVisitorGrantablePermissionsOfTheVisitorRole(): void
    {
        $principal = $this->factory->visitor($this->visitor);

        self::assertTrue($principal->isAnonymous());
        self::assertSame(['access.applications.submit'], $principal->permissionNames);
        self::assertSame([], $this->factory->visitor(null)->permissionNames);
    }

    public function testUsersHoldTheirRolesAndTheVisitorRoleButNoStaleNames(): void
    {
        $editor = new Role('r-editor', 'Editor', null, ['members.edit', 'removed-plugin.edit']);

        $principal = $this->factory->user('u-1', $this->visitor, [$editor]);

        self::assertSame('u-1', $principal->user?->value);
        self::assertSame(['access.applications.submit', 'members.edit'], $principal->permissionNames);
    }

    public function testAdministratorsHoldEveryRegisteredPermission(): void
    {
        $administrator = new Role('r-admin', 'Administrator', BuiltinRole::Administrator, []);

        $principal = $this->factory->user('u-1', $this->visitor, [$administrator]);

        self::assertSame(['access.applications.submit', 'access.users.manage', 'gallery.upload', 'members.edit'], $principal->permissionNames);
    }
}

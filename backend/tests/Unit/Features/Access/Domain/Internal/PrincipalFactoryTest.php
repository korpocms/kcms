<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Extensions\NamedGroup;
use Kcms\Features\Access\Domain\Extensions\PermissionSource;
use Kcms\Features\Access\Domain\Extensions\SourceGrants;
use Kcms\Features\Access\Domain\Internal\GroupPermissionService;
use Kcms\Features\Access\Domain\Internal\PrincipalFactory;
use Kcms\Features\Access\Domain\Model\User;
use Kcms\Features\Access\Domain\Ports\GroupPermissionRepository;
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
        $this->factory = new PrincipalFactory(self::REGISTERED, ['access.applications.submit'], self::groupPermissions([]));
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
        $factory = new PrincipalFactory(self::REGISTERED, ['access.applications.submit'], self::groupPermissions([]), [
            self::source(new SourceGrants(['members.edit', 'removed.plugin'], [new NamedGroup('semesters.position:1', 'Senior', 'Funktion')])),
            self::source(new SourceGrants(['members.edit'], [new NamedGroup('members.status:2', 'aktiv', 'Status'), new NamedGroup('semesters.position:1', 'Senior', 'Funktion')])),
        ]);
        $user = self::user(null);

        $grants = $factory->grants($user);
        $principal = $factory->principal($user, $grants);

        self::assertSame(['aktiv', 'Senior'], array_map(static fn (NamedGroup $group): string => $group->displayName, $grants->groups));
        self::assertSame(['access.applications.submit', 'members.edit'], $principal->permissionNames);
        self::assertSame(['members.status:2', 'semesters.position:1'], $principal->groupReferences);
    }

    public function testUsersAlsoHoldWhatTheirGrantsImply(): void
    {
        $factory = new PrincipalFactory(
            [...self::REGISTERED, 'members.view'],
            ['access.applications.submit'],
            self::groupPermissions(['members.status:2' => ['members.edit']]),
            [self::source(new SourceGrants([], [new NamedGroup('members.status:2', 'aktiv', 'Status')]))],
            ['members.edit' => ['members.view']],
        );

        self::assertSame(['access.applications.submit', 'members.edit', 'members.view'], $factory->user(self::user(null))->permissionNames);
    }

    public function testUsersAddWhatTheirGroupsGrantButNeverPermissionsReservedForAdministrators(): void
    {
        $factory = new PrincipalFactory(
            self::REGISTERED,
            ['access.applications.submit'],
            self::groupPermissions(['semesters.position:1' => ['gallery.upload', 'access.users.manage'], 'members.status:9' => ['members.edit']]),
            [self::source(new SourceGrants([], [new NamedGroup('semesters.position:1', 'Senior', 'Funktion')]))],
        );

        self::assertSame(['access.applications.submit', 'gallery.upload'], $factory->user(self::user(null))->permissionNames);
    }

    /**
     * Groups can be granted members.edit and gallery.upload only.
     *
     * @param array<string, list<string>> $stored permission names by group reference
     */
    private static function groupPermissions(array $stored): GroupPermissionService
    {
        $repository = new readonly class($stored) implements GroupPermissionRepository {
            /**
             * @param array<string, list<string>> $stored
             */
            public function __construct(private array $stored) {}

            public function permissionsOf(array $groupReferences): array
            {
                return array_values(array_unique(array_merge(...array_map(fn (string $group): array => $this->stored[$group] ?? [], $groupReferences))));
            }

            public function replace(string $groupReference, array $permissionNames): void {}
        };

        return new GroupPermissionService($repository, ['members.edit', 'gallery.upload']);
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

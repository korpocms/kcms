<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Kartellverband\Domain\Internal;

use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\UserReference;
use Kcms\Features\Kartellverband\Domain\Internal\OwnMember;
use Kcms\Features\Kartellverband\Domain\PublicApi\KartellverbandPermission;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class OwnMemberTest extends TestCase
{
    public function testTheOwnMemberNeedsTheOwnPermission(): void
    {
        $principal = Principal::user(new UserReference('u-1'), [], ['members.member:m-1', 'members.status:s-1']);

        self::assertSame(KartellverbandPermission::OwnManage, OwnMember::required($principal, 'm-1', KartellverbandPermission::OwnManage, KartellverbandPermission::Manage));
        self::assertSame(KartellverbandPermission::Manage, OwnMember::required($principal, 'm-2', KartellverbandPermission::OwnManage, KartellverbandPermission::Manage));
    }

    public function testAVisitorHasNoOwnMember(): void
    {
        self::assertSame(KartellverbandPermission::View, OwnMember::required(Principal::anonymous(), 'm-1', KartellverbandPermission::OwnView, KartellverbandPermission::View));
    }
}

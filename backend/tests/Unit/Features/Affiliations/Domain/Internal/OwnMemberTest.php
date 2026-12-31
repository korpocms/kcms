<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Affiliations\Domain\Internal;

use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Features\Affiliations\Domain\Internal\OwnMember;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsPermission;
use Kcms\Tests\Unit\Core\Security\TestUserReference;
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
        $principal = Principal::user(TestUserReference::of('u-1'), [], ['members.member:m-1', 'members.status:s-1']);

        self::assertSame(AffiliationsPermission::OwnManage, OwnMember::required($principal, 'm-1', AffiliationsPermission::OwnManage, AffiliationsPermission::AllManage));
        self::assertSame(AffiliationsPermission::AllManage, OwnMember::required($principal, 'm-2', AffiliationsPermission::OwnManage, AffiliationsPermission::AllManage));
    }

    public function testAVisitorHasNoOwnMember(): void
    {
        self::assertSame(AffiliationsPermission::AllView, OwnMember::required(Principal::anonymous(), 'm-1', AffiliationsPermission::OwnView, AffiliationsPermission::AllView));
    }
}

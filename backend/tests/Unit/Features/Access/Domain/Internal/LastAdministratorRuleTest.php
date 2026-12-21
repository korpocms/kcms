<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\LastAdministratorRule;
use Kcms\Features\Access\Domain\Model\AccountProblem;
use Kcms\Features\Access\Domain\Model\AccountRejected;
use Kcms\Features\Access\Domain\Model\User;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class LastAdministratorRuleTest extends TestCase
{
    public function testTheLastActiveAdministratorCannotLoseAdministration(): void
    {
        try {
            new LastAdministratorRule()->assertMayLoseAdministration('u-1', [self::user('u-1'), self::user('u-2', blocked: true)]);
            self::fail('The last administrator lost administration.');
        } catch (AccountRejected $rejected) {
            self::assertSame(AccountProblem::LastAdministrator, $rejected->problem);
        }
    }

    public function testAnAdministratorMayLoseAdministrationWhileAnotherActiveOneRemains(): void
    {
        $rule = new LastAdministratorRule();

        $rule->assertMayLoseAdministration('u-1', [self::user('u-1'), self::user('u-2')]);
        $rule->assertMayLoseAdministration('u-3', [self::user('u-1')]);
        $rule->assertMayLoseAdministration('u-2', [self::user('u-1'), self::user('u-2', blocked: true)]);

        $this->expectNotToPerformAssertions();
    }

    private static function user(string $id, bool $blocked = false): User
    {
        return new User($id, $id.'@verein.example', $id, null, $blocked ? new \DateTimeImmutable() : null, new \DateTimeImmutable(), new \DateTimeImmutable());
    }
}

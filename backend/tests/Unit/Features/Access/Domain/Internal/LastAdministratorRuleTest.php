<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\LastAdministratorRule;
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
        self::assertFalse(new LastAdministratorRule()->allowsLosingAdministration('u-1', [self::user('u-1'), self::user('u-2', blocked: true)]));
    }

    public function testAnAdministratorMayLoseAdministrationWhileAnotherActiveOneRemains(): void
    {
        $rule = new LastAdministratorRule();

        self::assertTrue($rule->allowsLosingAdministration('u-1', [self::user('u-1'), self::user('u-2')]));
        self::assertTrue($rule->allowsLosingAdministration('u-3', [self::user('u-1')]));
        self::assertTrue($rule->allowsLosingAdministration('u-2', [self::user('u-1'), self::user('u-2', blocked: true)]));
    }

    private static function user(string $id, bool $blocked = false): User
    {
        return new User($id, $id.'@verein.example', $id, null, $blocked ? new \DateTimeImmutable() : null, new \DateTimeImmutable(), new \DateTimeImmutable());
    }
}

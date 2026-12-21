<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Access\Domain\Internal;

use Kcms\Features\Access\Domain\Internal\PasswordHasher;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class PasswordHasherTest extends TestCase
{
    public function testPasswordsAreHashedWithArgon2id(): void
    {
        $hasher = new PasswordHasher();
        $hash = $hasher->hash('correct horse battery staple');

        self::assertStringStartsWith('$argon2id$', $hash);
        self::assertTrue($hasher->verify('correct horse battery staple', $hash));
        self::assertFalse($hasher->verify('correct horse battery stable', $hash));
        self::assertFalse($hasher->needsRehash($hash));
    }

    public function testAHashWithAnOutdatedCostNeedsARehashButStillVerifies(): void
    {
        $outdated = password_hash('correct horse battery staple', PASSWORD_ARGON2ID, ['memory_cost' => 1024, 'time_cost' => 1]);
        $hasher = new PasswordHasher();

        self::assertTrue($hasher->verify('correct horse battery staple', $outdated));
        self::assertTrue($hasher->needsRehash($outdated));
    }
}

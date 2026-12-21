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

    public function testTheBcryptFallbackUsesEveryByteOfLongPasswords(): void
    {
        $hasher = new PasswordHasher(PASSWORD_BCRYPT);
        $prefix = str_repeat('a', 72);
        $hash = $hasher->hash($prefix.'first');

        self::assertStringStartsWith('$2y$', $hash);
        self::assertTrue($hasher->verify($prefix.'first', $hash));
        self::assertFalse($hasher->verify($prefix.'second', $hash));
    }

    public function testAHashOfAnotherAlgorithmNeedsARehashButStillVerifies(): void
    {
        $bcrypt = new PasswordHasher(PASSWORD_BCRYPT)->hash('correct horse battery staple');
        $hasher = new PasswordHasher();

        self::assertTrue($hasher->verify('correct horse battery staple', $bcrypt));
        self::assertTrue($hasher->needsRehash($bcrypt));
    }
}

<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Security;

use Kcms\Core\Security\PublicApi\UserReference;

/**
 * A user reference for tests, whose values are always valid.
 */
final class TestUserReference
{
    private function __construct() {}

    public static function of(string $value): UserReference
    {
        $reference = UserReference::parse($value);
        if (!$reference instanceof UserReference) {
            throw new \LogicException(sprintf('Invalid test user reference "%s".', $value));
        }

        return $reference;
    }
}

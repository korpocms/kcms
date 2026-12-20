<?php

declare(strict_types=1);

namespace Kcms\Core\Security\PublicApi;

/**
 * An opaque reference to a user (ADR 027). Features that relate records to
 * users store its value and compare references, without knowing what a
 * user is or depending on the feature that owns users.
 */
final readonly class UserReference
{
    private const int MAX_LENGTH = 64;

    public function __construct(public string $value)
    {
        if ('' === $value || strlen($value) > self::MAX_LENGTH || 1 !== preg_match('/^[A-Za-z0-9._-]+$/', $value)) {
            throw new \InvalidArgumentException('Invalid user reference.');
        }
    }

    public function equals(self $other): bool
    {
        return $this->value === $other->value;
    }
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Extensions;

/**
 * The writer of a circular (PRD 009): the name of the own member, or the
 * account's name without one, and the addresses replies can go to.
 */
final readonly class CircularAuthor
{
    /**
     * @param ?string $profileAddress the e-mail address of the own member's profile
     * @param ?string $loginAddress   the login address of the account
     */
    public function __construct(
        public string $name,
        public ?string $profileAddress,
        public ?string $loginAddress,
    ) {}
}

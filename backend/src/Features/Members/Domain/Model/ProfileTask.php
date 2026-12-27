<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * One open task of a member's own profile data; addressIndex and
 * addressLabel name the address to confirm, counted from 0.
 */
final readonly class ProfileTask
{
    public function __construct(
        public ProfileTaskKind $kind,
        public ?int $addressIndex = null,
        public ?string $addressLabel = null,
    ) {}
}

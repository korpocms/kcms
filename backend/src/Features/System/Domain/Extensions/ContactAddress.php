<?php

declare(strict_types=1);

namespace Kcms\Features\System\Domain\Extensions;

/**
 * A user's e-mail address and display name.
 */
final readonly class ContactAddress
{
    public function __construct(
        public string $address,
        public string $name,
    ) {}
}

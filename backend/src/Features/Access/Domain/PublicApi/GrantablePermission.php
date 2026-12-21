<?php

declare(strict_types=1);

namespace Kcms\Features\Access\Domain\PublicApi;

/**
 * A permission a group can be granted: neither always granted nor
 * reserved for administrators (ADR 027).
 */
final readonly class GrantablePermission
{
    public function __construct(
        public string $name,
        public string $label,
        public string $description,
        /** The feature or plugin that declares it, the part of the name before the first dot. */
        public string $source,
        /** @var list<string> the names of the grantable permissions that granting it includes */
        public array $implies,
    ) {}
}

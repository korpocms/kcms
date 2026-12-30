<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * Another organization as an organization's page links to it, such as
 * its mother or a daughter: enough to name it and lead to its page.
 */
final readonly class OrganizationLink
{
    public function __construct(
        public string $id,
        public string $slug,
        public ?string $type,
        public string $name,
        public string $city,
    ) {}
}

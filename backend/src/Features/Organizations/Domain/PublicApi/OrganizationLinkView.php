<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * Another organization as an organization's page links to it, such as
 * its mother or a daughter.
 */
final readonly class OrganizationLinkView
{
    public function __construct(
        public string $id,
        public string $slug,
        public ?string $type,
        public string $name,
        public string $city,
    ) {}
}

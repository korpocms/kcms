<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * An organization as an import writes it (PRD 015): created when isNew,
 * otherwise replacing every field of the one with the ID, which keeps
 * its slug. From then on it counts as imported from the source's entry
 * with the key.
 */
final readonly class ImportedOrganization
{
    public function __construct(
        public string $id,
        public string $slug,
        public bool $isNew,
        public string $importSource,
        public string $importKey,
        public OrganizationDraft $draft,
    ) {}
}

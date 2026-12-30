<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * An organization with every field as it is saved, as an import compares
 * it (PRD 015): its ID, slug, and the source and key of the file entry it
 * was imported from, both null for one that no file brought.
 */
final readonly class StoredOrganization
{
    public function __construct(
        public string $id,
        public string $slug,
        public ?string $importSource,
        public ?string $importKey,
        public OrganizationDraft $draft,
    ) {}
}

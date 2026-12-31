<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

/**
 * The section "Weitere Mitgliedschaften" of a member's profile: the
 * affiliations by the name of the organization, and whether the caller
 * may change them.
 */
final readonly class AffiliationsView
{
    /**
     * @param list<AffiliationView> $affiliations
     */
    public function __construct(
        public array $affiliations,
        public bool $canEdit,
    ) {}
}

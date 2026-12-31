<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Model;

/**
 * A member's membership in another association. The member and the
 * organization are references to the features that own them; a member has
 * at most one affiliation per organization.
 */
final readonly class Affiliation
{
    public function __construct(
        public string $id,
        public string $memberId,
        public string $organizationId,
    ) {}
}

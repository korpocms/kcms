<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\Extensions;

/**
 * The organizations a member can belong to. App implements it with the
 * feature that owns the register of Korporationen, which this feature
 * does not know (ADR 001).
 */
interface OrganizationDirectory
{
    /**
     * @return list<DirectoryOrganization>|OrganizationsFailure ordered for display
     */
    #[\NoDiscard]
    public function organizations(): array|OrganizationsFailure;
}

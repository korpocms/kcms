<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

enum OrganizationRefused implements OrganizationFailure
{
    /** No organization has this slug. */
    case UnknownOrganization;
}

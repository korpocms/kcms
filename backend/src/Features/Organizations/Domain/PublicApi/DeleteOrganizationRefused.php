<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

enum DeleteOrganizationRefused implements DeleteOrganizationFailure
{
    /** No organization has this ID. */
    case UnknownOrganization;

    /** The organization is the mother of another, or another merged into it. */
    case StillReferenced;
}

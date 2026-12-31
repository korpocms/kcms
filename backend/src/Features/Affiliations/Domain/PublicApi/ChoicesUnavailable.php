<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Domain\PublicApi;

enum ChoicesUnavailable implements ChoicesFailure
{
    /** The feature that owns the organizations could not read them. */
    case OrganizationsUnavailable;
}

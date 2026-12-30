<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed ListOrganizationsDenied|ListOrganizationsUnavailable */
interface ListOrganizationsFailure extends Failure {}

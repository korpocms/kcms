<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed DeleteOrganizationDenied|DeleteOrganizationRefused|DeleteOrganizationUnavailable */
interface DeleteOrganizationFailure extends Failure {}

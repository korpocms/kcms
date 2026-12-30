<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed SaveOrganizationDenied|SaveOrganizationRefused|SaveOrganizationUnavailable */
interface SaveOrganizationFailure extends Failure {}

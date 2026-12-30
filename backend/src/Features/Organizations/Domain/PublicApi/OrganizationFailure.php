<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed OrganizationDenied|OrganizationRefused|OrganizationUnavailable */
interface OrganizationFailure extends Failure {}

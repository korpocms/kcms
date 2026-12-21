<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed FieldValueRejected|SaveFieldsDenied|SaveFieldsUnavailable */
interface SaveMemberFieldsFailure extends Failure {}

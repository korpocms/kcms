<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed FieldValueRefused|SaveMemberFieldsDenied|SaveMemberFieldsRefused */
interface SaveMemberFieldsFailure extends Failure {}

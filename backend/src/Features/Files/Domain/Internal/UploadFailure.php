<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/** @phpstan-sealed UploadNameTaken|UploadRefused */
interface UploadFailure extends Failure {}

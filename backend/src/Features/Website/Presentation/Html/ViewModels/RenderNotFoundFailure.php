<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Core\Result\PublicApi\Failure;

enum RenderNotFoundFailure implements Failure
{
    /** A template failed; the renderer has logged why. */
    case RenderingFailed;
}

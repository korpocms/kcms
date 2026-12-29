<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Presentation\Html\ViewModels;

use Kcms\Core\Result\PublicApi\Failure;

enum RenderBlockFailure implements Failure
{
    /** This release has no view for the block's type. */
    case UnknownType;

    /** The template failed; the renderer has logged why. */
    case RenderingFailed;
}

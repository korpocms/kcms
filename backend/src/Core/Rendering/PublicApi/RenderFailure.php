<?php

declare(strict_types=1);

namespace Kcms\Core\Rendering\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a template could not be rendered. Callers see only these cases,
 * never the engine's exceptions, so they need no Latte classes
 * (ADR 028). The renderer logs the engine's explanation.
 */
enum RenderFailure implements Failure
{
    /** The template file does not exist, for example in an incomplete release. */
    case TemplateMissing;

    /** The template is not valid Latte. */
    case TemplateInvalid;

    /** The template could not be read, or the compiled template not written to or loaded from the cache. */
    case FileAccessFailed;
}

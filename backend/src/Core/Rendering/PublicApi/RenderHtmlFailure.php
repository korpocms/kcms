<?php

declare(strict_types=1);

namespace Kcms\Core\Rendering\PublicApi;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why a template could not be rendered into HTML. The renderer logs the
 * engine's explanation, which callers never see (ADR 028).
 */
enum RenderHtmlFailure implements Failure
{
    /** The template file does not exist, for example in an incomplete release. */
    case TemplateMissing;

    /** The template is not valid Latte. */
    case TemplateInvalid;

    /** The template could not be read, or the compiled template not written to or loaded from the cache. */
    case FileAccessFailed;
}

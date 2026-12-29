<?php

declare(strict_types=1);

namespace Kcms\Core\Rendering\Internal;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the engine could not render a template. The renderers map it to
 * their own failures.
 */
enum RenderTemplateFailure implements Failure
{
    /** The template file does not exist. */
    case TemplateMissing;

    /** The template is not valid Latte. */
    case TemplateInvalid;

    /** The template could not be read, or the compiled template not written to or loaded from the cache. */
    case FileAccessFailed;
}

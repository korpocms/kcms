<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * How the browser handles a file response (Content-Disposition, RFC 6266).
 */
enum FileDisposition
{
    /** Shown in the browser, sandboxed by Content-Security-Policy. */
    case Inline;

    /** Saved as a download. */
    case Attachment;
}

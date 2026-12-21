<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

use Kcms\Core\Result\PublicApi\Failure;

/**
 * Why the manifest of an extracted package cannot be used.
 */
enum ReadManifestFailure implements Failure
{
    /** The package has no readable manifest of at most 64 KiB at its root. */
    case Unreadable;

    case NotJson;

    case NotObject;
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * The cases without data.
 */
enum ExtractPackageError implements ExtractPackageFailure
{
    /** The archive is not a valid ZIP file. */
    case NotZip;

    /** The archive has no manifest at its root; packages have no top-level folder. */
    case ManifestMissing;
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

/**
 * The cases without data.
 */
enum ManifestMismatch implements CheckManifestFailure
{
    /** The manifest format is not the supported one. */
    case UnsupportedFormat;

    /** The requirements differ from those of the index entry. */
    case RequirementsDiffer;

    /** "provides" is no object with only "contracts". */
    case InvalidProvides;

    /** The provided contracts differ from those of the index entry. */
    case ContractsDiffer;
}

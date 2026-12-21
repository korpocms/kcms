<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

enum IndexMalformed implements ParseIndexFailure
{
    /** The index is not valid JSON, or nested too deeply. */
    case NotJson;

    /** The index is not a JSON object. */
    case NotObject;

    /** The index has a format this version does not know. */
    case UnsupportedFormat;

    /** The repository is not a non-empty string. */
    case InvalidRepository;

    /** The sequence is not a positive integer. */
    case InvalidSequence;

    /** The packages are not a list. */
    case PackagesNotList;

    /** The expiry is not an RFC 3339 UTC time. */
    case InvalidExpiry;
}

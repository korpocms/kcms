<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

/**
 * What is wrong at a place of a file to import (PRD 015).
 */
enum ImportFileProblem
{
    /** The file is not JSON. */
    case NotJson;

    /** The format is not kcms.organizations. */
    case UnknownFormat;

    /** The version is not one this KCMS reads. */
    case UnsupportedVersion;

    /** A required field is missing or empty. */
    case MissingField;

    /** A field has the wrong JSON type. */
    case WrongType;

    /** A value the register does not take, such as a date that does not exist. */
    case InvalidValue;

    /** Another entry has the same key, ignoring case. */
    case DuplicateKey;
}

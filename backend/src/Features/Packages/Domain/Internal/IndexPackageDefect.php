<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Internal;

/**
 * What is wrong with a package entry of an index, in the order the parser
 * checks it.
 */
enum IndexPackageDefect
{
    /** The entry is not a JSON object. */
    case NotObject;

    /** The id is not lowercase letters and digits joined by single hyphens. */
    case InvalidId;

    /** The type is neither one this application installs nor one it skips. */
    case UnknownType;

    /** The version is not SemVer 2.0. */
    case InvalidVersion;

    /** The location is absolute, a URL, or has ".." segments. */
    case UnsafeLocation;

    /** The size is not a positive integer. */
    case InvalidSize;

    /** The digest is not a lowercase hexadecimal SHA-256 digest. */
    case InvalidDigest;

    /** "provides" is not an object with only a "contracts" list. */
    case InvalidProvides;

    /** A provided contract is not SemVer 2.0. */
    case InvalidProvidedContract;

    /** A provided contract is listed twice. */
    case DuplicateProvidedContract;

    /** A package of a type other than core provides contracts. */
    case ContractsNotFromCore;

    /** "requires" is not an object. */
    case RequiresNotObject;

    /** "requires" maps a name to something other than a constraint string. */
    case InvalidRequirement;

    /** Another entry has the same id and a version of equal precedence. */
    case DuplicateVersion;
}

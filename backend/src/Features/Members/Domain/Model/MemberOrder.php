<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Model;

/**
 * The order in which the store returns searched members. Every order
 * ends with the member ID, so pages do not overlap.
 */
enum MemberOrder
{
    /** Members whose every word starts a word first, then by last and first name. */
    case Relevance;

    /** By last and first name, A to Z. */
    case Name;

    /** By last and first name, Z to A. */
    case NameDescending;

    /** By the sort order of the status today, then by name; members without a status last. */
    case Status;

    /** By the sort order of the status today from the end, then by name; members without a status last. */
    case StatusDescending;
}

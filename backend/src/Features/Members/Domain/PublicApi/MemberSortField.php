<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * What a member search sorts by (PRD 011).
 */
enum MemberSortField: string
{
    /** The best match first, then by name; the direction does not apply. */
    case Relevance = 'relevance';

    /** By last and first name. */
    case Name = 'name';

    /** By the configured order of the status today, then by name; members without a status last. */
    case Status = 'status';
}

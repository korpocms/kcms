<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * A search for members (PRD 011): every word must occur in the first
 * name, last name, or nickname, as the start of a word or inside one,
 * ignoring case and accents; every phrase must occur as a whole; no
 * excluded word or phrase may occur.
 *
 * Sorted by relevance, only the best MAX_RESULTS matches can be paged
 * through; sorted by name or status, every match can.
 */
final readonly class MemberQuery
{
    /** The most members one page holds, and the most ranked by relevance. */
    public const int MAX_RESULTS = 200;

    /**
     * @param list<string> $words
     * @param list<string> $phrases
     * @param list<string> $excluded words and phrases
     * @param int          $limit    the most members on the page, up to MAX_RESULTS
     */
    public function __construct(
        public array $words = [],
        public array $phrases = [],
        public array $excluded = [],
        public MemberStatusFilter $statuses = new MemberStatusFilter(),
        public MemberSortField $sort = MemberSortField::Name,
        public bool $descending = false,
        public int $offset = 0,
        public int $limit = 50,
    ) {}
}

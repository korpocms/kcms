<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Internal;

use Kcms\Core\TextMatching\PublicApi\Score;
use Kcms\Features\Members\Domain\Model\Member;

/**
 * A member a search found, with the status today and how well it
 * matched.
 */
final readonly class FoundMember
{
    /**
     * @param list<array{int, int}> $highlights         the matched parts of the full name "First Last"
     * @param list<array{int, int}> $nicknameHighlights the matched parts of the nickname
     */
    public function __construct(
        public Member $member,
        public ?string $statusId,
        public Score $score,
        public array $highlights,
        public array $nicknameHighlights,
    ) {}
}

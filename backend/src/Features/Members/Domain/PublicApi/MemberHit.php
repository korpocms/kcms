<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

use Kcms\Core\TextMatching\PublicApi\Score;

/**
 * A member a search found, with the ID of the status today, or null, and
 * how well it matched. Highlights are `[start, end]` ranges, end
 * exclusive, in UTF-16 code units of the full name "First Last";
 * nickname highlights are the same in the nickname, empty without one.
 */
final readonly class MemberHit
{
    /**
     * @param list<array{int, int}> $highlights
     * @param list<array{int, int}> $nicknameHighlights
     */
    public function __construct(
        public string $id,
        public string $firstName,
        public string $lastName,
        public ?string $nickname,
        public ?string $currentStatusId,
        /** The day the member left, YYYY-MM-DD, if they did. */
        public ?string $leftAt,
        /** The day the member died, YYYY-MM-DD, if they did. */
        public ?string $diedAt,
        public Score $score,
        public array $highlights,
        public array $nicknameHighlights,
    ) {}
}

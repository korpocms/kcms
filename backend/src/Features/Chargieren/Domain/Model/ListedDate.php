<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Model;

/**
 * A Chargiertermin in a list: with how many take part, and whether the
 * member asking is one of them.
 */
final readonly class ListedDate
{
    public function __construct(
        public ChargierenDate $date,
        public int $participantCount,
        public bool $isParticipant,
    ) {}
}

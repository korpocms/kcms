<?php

declare(strict_types=1);

namespace Kcms\Features\Chargieren\Domain\Model;

/**
 * A Chargiertermin at its host with how many members take part.
 */
final readonly class Visit
{
    public function __construct(
        public ChargierenDate $date,
        public int $participantCount,
    ) {}
}

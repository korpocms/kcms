<?php

declare(strict_types=1);

namespace Kcms\Features\Events\Domain\Model;

/**
 * A Verbindlichkeit: how binding an event is, such as hochoffiziell, with
 * its Kürzel. It carries no rules (PRD 007).
 */
final readonly class Obligation
{
    public function __construct(
        public string $id,
        public string $displayName,
        public string $abbreviation,
        public int $sortOrder,
    ) {}
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * An entry of the activity log, which only files.manage reads (ADR 040).
 * The path is the node's path when it happened, since nodes move and
 * disappear.
 */
final readonly class ActivityEntry
{
    /**
     * @param string                    $userRef   the account that acted
     * @param string                    $path      such as "/Vorstand/Protokolle/Convent.pdf"
     * @param array<string, int|string> $detail    what else the action records, stored as JSON
     * @param \DateTimeImmutable        $expiresAt when the retention removes the entry
     */
    public function __construct(
        public string $id,
        public \DateTimeImmutable $occurredAt,
        public string $userRef,
        public ActivityAction $action,
        public string $path,
        public array $detail,
        public \DateTimeImmutable $expiresAt,
    ) {}
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * An entry of the activity log.
 */
final readonly class ActivityEntryView
{
    /**
     * @param null|string $person the name of the person who acted; null if none did
     * @param string      $action delete, replace, move, grants, or revoke
     * @param string      $path   the path when it happened
     */
    public function __construct(
        public string $id,
        public \DateTimeImmutable $occurredAt,
        public ?string $person,
        public string $action,
        public string $path,
        public ActivityDetailView $detail,
    ) {}
}

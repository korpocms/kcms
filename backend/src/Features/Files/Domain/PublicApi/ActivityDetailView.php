<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * What else an entry of the activity log records; what its action does
 * not record is null.
 */
final readonly class ActivityDetailView
{
    /**
     * @param null|int                      $files        delete: the files removed
     * @param null|int                      $directories  delete: the directories removed, the item itself included
     * @param null|int                      $previousSize replace: the size before
     * @param null|int                      $size         replace: the size after
     * @param null|string                   $to           move: the path after the move
     * @param list<ActivityGroupChangeView> $groups       grants and revoke: the groups whose access changed
     */
    public function __construct(
        public ?int $files,
        public ?int $directories,
        public ?int $previousSize,
        public ?int $size,
        public ?string $to,
        public array $groups,
    ) {}
}

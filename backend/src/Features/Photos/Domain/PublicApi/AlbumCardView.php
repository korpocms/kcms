<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

/**
 * An event with photos: its first day in the instance's time zone, in the
 * form YYYY-MM-DD, how many photos it has, and up to three of the first
 * ones taken, in order.
 */
final readonly class AlbumCardView
{
    /**
     * @param non-empty-list<string> $previewPhotoIds
     */
    public function __construct(
        public string $eventId,
        public string $title,
        public string $firstDay,
        public int $photoCount,
        public array $previewPhotoIds,
    ) {}
}

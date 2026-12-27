<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Model;

/**
 * How many photos an event has, and its first ones taken, which stand
 * for its album.
 */
final readonly class AlbumCount
{
    /**
     * @param non-empty-list<string> $previewPhotoIds
     */
    public function __construct(
        public string $eventRef,
        public int $photoCount,
        public array $previewPhotoIds,
    ) {}
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Model;

/**
 * How many photos an event has, and the first one taken, which stands
 * for its album.
 */
final readonly class AlbumCount
{
    public function __construct(
        public string $eventRef,
        public int $photoCount,
        public string $coverPhotoId,
    ) {}
}

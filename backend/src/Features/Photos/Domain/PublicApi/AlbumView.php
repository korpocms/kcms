<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

/**
 * The album of an event, with what the caller may do with it.
 */
final readonly class AlbumView
{
    /**
     * @param list<PhotoView> $photos by the time they were taken, then by upload
     */
    public function __construct(
        public string $eventId,
        public string $title,
        public string $firstDay,
        public array $photos,
        public bool $canUpload,
        public bool $canChangeVisibility,
    ) {}
}

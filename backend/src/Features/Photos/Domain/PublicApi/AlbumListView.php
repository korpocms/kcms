<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

/**
 * The albums the caller may see, newest event first; the events without
 * photos to upload into, only for a caller who may upload; and whether
 * the caller may upload.
 */
final readonly class AlbumListView
{
    /**
     * @param list<AlbumCardView>   $albums
     * @param list<EventChoiceView> $eventsWithoutPhotos
     */
    public function __construct(
        public array $albums,
        public array $eventsWithoutPhotos,
        public bool $canUpload,
    ) {}
}

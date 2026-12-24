<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

/**
 * The albums the caller may see, newest event first, and whether the
 * caller may upload.
 */
final readonly class AlbumListView
{
    /**
     * @param list<AlbumCardView> $albums
     */
    public function __construct(
        public array $albums,
        public bool $canUpload,
    ) {}
}

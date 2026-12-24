<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Model;

/**
 * The photos of an album with the names of their uploaders.
 */
final readonly class AlbumContent
{
    /**
     * @param list<Photo>           $photos by the time they were taken, then by upload
     * @param array<string, string> $names  the name by account reference
     */
    public function __construct(
        public array $photos,
        public array $names,
    ) {}
}

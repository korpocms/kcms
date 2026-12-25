<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\PublicApi;

/**
 * A photo of an album, with the name of who uploaded it, whether the
 * caller did, and whether the caller may delete it. Times are UTC.
 */
final readonly class PhotoView
{
    public function __construct(
        public string $id,
        public bool $isPublic,
        public ?\DateTimeImmutable $takenAt,
        public \DateTimeImmutable $uploadedAt,
        public string $uploadedBy,
        public string $originalName,
        public int $width,
        public int $height,
        public bool $isOwn,
        public bool $canDelete,
    ) {}
}

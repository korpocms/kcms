<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Model;

/**
 * A photo of the album of an event (ADR 048). Times are UTC; takenAt is
 * null when the browser could not read it. Width and height are those of
 * the stored original, size the bytes of all its files.
 */
final readonly class Photo
{
    public function __construct(
        public string $id,
        public string $eventRef,
        public bool $isPublic,
        public ?\DateTimeImmutable $takenAt,
        public int $width,
        public int $height,
        public int $size,
        public string $originalName,
        public string $uploadedBy,
        public \DateTimeImmutable $uploadedAt,
    ) {}
}

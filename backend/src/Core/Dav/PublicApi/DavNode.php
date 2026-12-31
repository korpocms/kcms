<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\PublicApi;

/**
 * A directory or file of a tree.
 */
final readonly class DavNode
{
    /**
     * @param null|string $id        how the tree finds the node again; null only for its root
     * @param null|int    $size      for a file, in bytes
     * @param null|string $mediaType for a file
     * @param null|string $etag      for a file: changes whenever its bytes do, without quotes
     */
    public function __construct(
        public ?string $id,
        public string $name,
        public bool $isDirectory,
        public ?\DateTimeImmutable $changedAt = null,
        public ?int $size = null,
        public ?string $mediaType = null,
        public ?string $etag = null,
    ) {}
}

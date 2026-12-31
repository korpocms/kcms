<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * A directory or file as the list shows it.
 */
final readonly class EntryView
{
    /**
     * @param string      $kind      "directory" or "file"
     * @param null|string $mediaType for a file, as detected from its content
     * @param null|int    $size      for a file, in bytes
     * @param string      $updatedBy the name of the account that changed it last
     * @param null|string $etag      for a file, as Download has it: changes whenever the bytes do, without quotes
     */
    public function __construct(
        public string $id,
        public string $kind,
        public string $name,
        public ?string $mediaType,
        public ?int $size,
        public \DateTimeImmutable $updatedAt,
        public string $updatedBy,
        public ?string $etag,
    ) {}
}

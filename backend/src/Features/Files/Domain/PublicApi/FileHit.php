<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

use Kcms\Core\TextMatching\PublicApi\Score;

/**
 * A file or directory a search found, as the list shows it, with where
 * it lies and how well it matched.
 */
final readonly class FileHit
{
    /**
     * @param string                $kind        "directory" or "file"
     * @param null|string           $mediaType   for a file, as detected from its content
     * @param null|int              $size        for a file, in bytes
     * @param string                $updatedBy   the name of the account that changed it last
     * @param null|string           $directoryId the directory it lies in; null for a root
     * @param list<string>          $path        the names of the directories from the root down to the one it lies in
     * @param list<array{int, int}> $highlights  ranges of the name that matched, `[start, end)` in UTF-16 code units
     */
    public function __construct(
        public string $id,
        public string $kind,
        public string $name,
        public ?string $mediaType,
        public ?int $size,
        public \DateTimeImmutable $updatedAt,
        public string $updatedBy,
        public ?string $directoryId,
        public array $path,
        public Score $score,
        public array $highlights,
    ) {}
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Files\DataAccess;

use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Files\Domain\Ports\DeleteBytesFailure;
use Kcms\Features\Files\Domain\Ports\FileBytes;
use Kcms\Features\Files\Domain\Ports\StoreBytesFailure;
use Kcms\Features\Files\Domain\Ports\StoredBytesFailure;
use Psr\Log\LoggerInterface;

/**
 * The bytes of the files in persistent storage (ADR 019, ADR 040):
 * <directory>/<ab>/<cd>/<id>, where <ab> and <cd> are the first two hex
 * pairs of the node's UUID. The disk name is the node ID without the
 * client's name or extension, so no upload can be executed, and two
 * levels of at most 256 directories keep every directory small. A failed
 * file operation is logged here.
 */
final readonly class ShardedFileBytes implements FileBytes
{
    /** A node ID: a UUID in lower-case hex, as the feature generates them. */
    private const string ID = '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/D';

    public function __construct(
        private string $directory,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function store(string $id, string $temporaryPath): ?StoreBytesFailure
    {
        $target = $this->path($id);
        $shard = dirname($target);
        if (!is_dir($shard) && !@mkdir($shard, 0o770, true) && !is_dir($shard)) {
            $this->logger->error('File directory not created', ['node' => $id]);

            return StoreBytesFailure::StorageFailed;
        }
        // Moved next to the target first and renamed over it, so a reader
        // sees the old or the new file, never a part. The upload may lie
        // on another file system, where PHP copies instead of renaming.
        $partial = $target.'.part';
        if (!@rename($temporaryPath, $partial) || !@rename($partial, $target)) {
            @unlink($partial);
            $this->logger->error('File not stored', ['node' => $id]);

            return StoreBytesFailure::StorageFailed;
        }

        return null;
    }

    public function path(string $id): string
    {
        if (1 !== preg_match(self::ID, $id)) {
            throw new Unrecoverable(sprintf('Node IDs are lower-case UUIDs that the feature generates, but "%s" is not.', $id));
        }

        return sprintf('%s/%s/%s/%s', $this->directory, substr($id, 0, 2), substr($id, 2, 2), $id);
    }

    #[\NoDiscard]
    public function delete(string $id): ?DeleteBytesFailure
    {
        $path = $this->path($id);
        if (is_file($path) && !@unlink($path)) {
            $this->logger->error('File not deleted', ['node' => $id]);

            return DeleteBytesFailure::StorageFailed;
        }

        return null;
    }

    public function freeBytes(): ?int
    {
        // The storage directory may not exist yet; its nearest existing
        // ancestor lies on the same file system.
        $directory = $this->directory;
        while (!is_dir($directory) && dirname($directory) !== $directory) {
            $directory = dirname($directory);
        }
        $free = @disk_free_space($directory);

        return false === $free ? null : (int) $free;
    }

    #[\NoDiscard]
    public function stored(): array|StoredBytesFailure
    {
        if (!is_dir($this->directory)) {
            return [];
        }
        $stored = [];

        try {
            $files = new \RecursiveIteratorIterator(new \RecursiveDirectoryIterator($this->directory, \FilesystemIterator::SKIP_DOTS));
            foreach ($files as $file) {
                if (!$file instanceof \SplFileInfo || !$file->isFile() || 1 !== preg_match(self::ID, $file->getFilename())) {
                    continue;
                }
                $written = \DateTimeImmutable::createFromFormat('U', (string) $file->getMTime());
                if (false !== $written) {
                    $stored[$file->getFilename()] = $written;
                }
            }
        } catch (\RuntimeException $e) {
            $this->logger->error('Stored files not listed', ['exception' => $e]);

            return StoredBytesFailure::StorageFailed;
        }

        return $stored;
    }
}

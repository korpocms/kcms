<?php

declare(strict_types=1);

namespace Kcms\Features\Members\DataAccess;

use Kcms\Features\Members\Domain\Model\PhotoCut;
use Kcms\Features\Members\Domain\Ports\DeletePhotoFailure;
use Kcms\Features\Members\Domain\Ports\PhotoFiles;
use Kcms\Features\Members\Domain\Ports\ReadPhotoFailure;
use Kcms\Features\Members\Domain\Ports\WritePhotoFailure;
use Psr\Log\LoggerInterface;

/**
 * Member photos as files in a directory of persistent storage, named as
 * ADR 019 names stored files: `<ab>/<cd>/<member ID>`, the square cut
 * with the suffix `-square`. A photo stored flat in legacyDirectory,
 * where photos were kept before, is still read and removed with the
 * member's next photo. A failed file operation is logged here.
 */
final readonly class DirectoryPhotoFiles implements PhotoFiles
{
    public function __construct(
        private string $directory,
        private LoggerInterface $logger,
        private ?string $legacyDirectory = null,
    ) {}

    #[\NoDiscard]
    public function read(string $memberId, PhotoCut $cut): ReadPhotoFailure|string
    {
        $path = $this->path($memberId, $cut);
        if (!is_file($path)) {
            $path = PhotoCut::Original === $cut ? $this->legacyPath($memberId) : null;
            if (null === $path || !is_file($path)) {
                return ReadPhotoFailure::NotFound;
            }
        }
        $bytes = @file_get_contents($path);
        if (false === $bytes) {
            $this->logger->error('Member photo not read', ['memberId' => $memberId]);

            return ReadPhotoFailure::StorageFailed;
        }

        return $bytes;
    }

    #[\NoDiscard]
    public function write(string $memberId, PhotoCut $cut, string $bytes): ?WritePhotoFailure
    {
        $path = $this->path($memberId, $cut);
        $shard = dirname($path);
        if (!is_dir($shard) && !@mkdir($shard, 0o770, true) && !is_dir($shard)) {
            $this->logger->error('Member photo directory not created', ['directory' => $shard]);

            return WritePhotoFailure::StorageFailed;
        }
        $partial = $path.'.part';
        // Written next to the target and renamed, so a reader never sees half a file.
        if (false === @file_put_contents($partial, $bytes) || !@rename($partial, $path)) {
            @unlink($partial);
            $this->logger->error('Member photo not written', ['memberId' => $memberId]);

            return WritePhotoFailure::StorageFailed;
        }
        $legacy = $this->legacyPath($memberId);
        if (PhotoCut::Original === $cut && null !== $legacy && is_file($legacy)) {
            // The new photo replaces the old one; a file left behind is only clutter.
            @unlink($legacy);
        }

        return null;
    }

    #[\NoDiscard]
    public function delete(string $memberId): ?DeletePhotoFailure
    {
        $paths = array_map(fn (PhotoCut $cut): string => $this->path($memberId, $cut), PhotoCut::cases());
        $paths[] = $this->legacyPath($memberId);
        foreach (array_filter($paths) as $path) {
            if (is_file($path) && !@unlink($path)) {
                $this->logger->error('Member photo not removed', ['memberId' => $memberId]);

                return DeletePhotoFailure::StorageFailed;
            }
        }

        return null;
    }

    private function path(string $memberId, PhotoCut $cut): string
    {
        $name = self::name($memberId);
        $suffix = match ($cut) {
            PhotoCut::Original => '',
            PhotoCut::Square => '-square',
        };

        return sprintf('%s/%s/%s/%s%s', $this->directory, substr($name, 0, 2), substr($name, 2, 2), $name, $suffix);
    }

    private function legacyPath(string $memberId): ?string
    {
        // ponytail: drop the legacy directory once no installation keeps photos there.
        return null === $this->legacyDirectory ? null : $this->legacyDirectory.'/'.self::name($memberId);
    }

    private static function name(string $memberId): string
    {
        // Member IDs are UUIDs; anything else cannot reach outside the directory.
        return (string) preg_replace('/[^A-Za-z0-9-]/', '', $memberId);
    }
}

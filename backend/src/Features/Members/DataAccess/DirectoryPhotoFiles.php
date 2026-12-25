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
 * Member photos as files in a directory of persistent storage (ADR 019),
 * named by the member ID, the square cut with a -square suffix. A failed
 * file operation is logged here.
 */
final readonly class DirectoryPhotoFiles implements PhotoFiles
{
    public function __construct(
        private string $directory,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function read(string $memberId, PhotoCut $cut): ReadPhotoFailure|string
    {
        $path = $this->path($memberId, $cut);
        if (!is_file($path)) {
            return ReadPhotoFailure::NotFound;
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
        if (!is_dir($this->directory) && !@mkdir($this->directory, 0o770, true) && !is_dir($this->directory)) {
            $this->logger->error('Member photo directory not created', ['directory' => $this->directory]);

            return WritePhotoFailure::StorageFailed;
        }
        $path = $this->path($memberId, $cut);
        $temporary = $path.'.tmp';
        // Written next to the target and renamed, so a reader never sees half a file.
        if (false === @file_put_contents($temporary, $bytes) || !@rename($temporary, $path)) {
            @unlink($temporary);
            $this->logger->error('Member photo not written', ['memberId' => $memberId]);

            return WritePhotoFailure::StorageFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function delete(string $memberId): ?DeletePhotoFailure
    {
        foreach (PhotoCut::cases() as $cut) {
            $path = $this->path($memberId, $cut);
            if (is_file($path) && !@unlink($path)) {
                $this->logger->error('Member photo not removed', ['memberId' => $memberId]);

                return DeletePhotoFailure::StorageFailed;
            }
        }

        return null;
    }

    private function path(string $memberId, PhotoCut $cut): string
    {
        // Member IDs are UUIDs; anything else cannot reach outside the directory.
        $name = preg_replace('/[^A-Za-z0-9-]/', '', $memberId);

        return $this->directory.'/'.$name.match ($cut) {
            PhotoCut::Full => '',
            PhotoCut::Square => '-square',
        };
    }
}

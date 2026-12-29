<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\DataAccess;

use Kcms\Core\Images\PublicApi\DecodeImageFailure;
use Kcms\Core\Images\PublicApi\Image;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Photos\Domain\Model\ImageSize;
use Kcms\Features\Photos\Domain\Model\StoredImage;
use Kcms\Features\Photos\Domain\Ports\ArchivePhotosFailure;
use Kcms\Features\Photos\Domain\Ports\DeletePhotoFilesFailure;
use Kcms\Features\Photos\Domain\Ports\PhotoFiles;
use Kcms\Features\Photos\Domain\Ports\StorePhotoFailure;
use Psr\Log\LoggerInterface;

/**
 * The files of the photos in persistent storage (ADR 019, ADR 048):
 * <directory>/<ab>/<cd>/<id>, <id>-large, and <id>-thumb, where <ab> and
 * <cd> are the first two hex pairs of the photo's UUID, as in the
 * Dateiablage (ADR 040). Every file is a JPEG that GD wrote from the
 * decoded pixels, so no metadata and nothing but the image survives. A
 * failed file operation is logged here.
 */
final readonly class GdPhotoFiles implements PhotoFiles
{
    /** A photo ID: a UUID in lower-case hex, as the feature generates them. */
    private const string ID = '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/D';

    /** The longest side accepted; decoding it needs about 64 MB. */
    private const int MAX_SIDE = 4000;

    private const int QUALITY = 85;

    public function __construct(
        private string $directory,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function store(string $id, string $sourcePath): StoredImage|StorePhotoFailure
    {
        $image = Image::decode($sourcePath, self::MAX_SIDE);
        if ($image instanceof DecodeImageFailure) {
            return match ($image) {
                DecodeImageFailure::ProcessingUnavailable => StorePhotoFailure::ProcessingUnavailable,
                DecodeImageFailure::UnsupportedImage => StorePhotoFailure::UnsupportedImage,
                DecodeImageFailure::TooLarge => StorePhotoFailure::TooLarge,
            };
        }
        $shard = dirname($this->path($id, ImageSize::Original));
        if (!is_dir($shard) && !@mkdir($shard, 0o770, true) && !is_dir($shard)) {
            $this->logger->error('Photo directory not created', ['photo' => $id]);

            return StorePhotoFailure::StorageFailed;
        }
        $written = [];
        $size = 0;
        foreach (ImageSize::cases() as $imageSize) {
            $target = $this->path($id, $imageSize);
            if (null !== $image->writeJpeg($target, $imageSize->longestSide(), self::QUALITY)) {
                foreach ($written as $path) {
                    @unlink($path);
                }
                $this->logger->error('Photo not stored', ['photo' => $id, 'size' => $imageSize->name]);

                return StorePhotoFailure::StorageFailed;
            }
            $written[] = $target;
            clearstatcache(true, $target);
            $size += (int) @filesize($target);
        }
        [$width, $height] = $image->scaledSize(ImageSize::Original->longestSide());

        return new StoredImage($width, $height, $size);
    }

    public function path(string $id, ImageSize $size): string
    {
        if (1 !== preg_match(self::ID, $id)) {
            throw new Unrecoverable(sprintf('Photo IDs are lower-case UUIDs that the feature generates, but "%s" is not.', $id));
        }
        $suffix = match ($size) {
            ImageSize::Original => '',
            ImageSize::Large => '-large',
            ImageSize::Thumb => '-thumb',
        };

        return sprintf('%s/%s/%s/%s%s', $this->directory, substr($id, 0, 2), substr($id, 2, 2), $id, $suffix);
    }

    #[\NoDiscard]
    public function delete(string $id): ?DeletePhotoFilesFailure
    {
        $failed = false;
        foreach (ImageSize::cases() as $size) {
            $path = $this->path($id, $size);
            if (is_file($path) && !@unlink($path)) {
                $failed = true;
            }
        }
        if ($failed) {
            $this->logger->error('Photo files not deleted', ['photo' => $id]);

            return DeletePhotoFilesFailure::StorageFailed;
        }

        return null;
    }

    #[\NoDiscard]
    public function archive(array $names): ArchivePhotosFailure|string
    {
        $path = @tempnam(sys_get_temp_dir(), 'kcms-photos-');
        if (false === $path) {
            $this->logger->error('Photo archive not created');

            return ArchivePhotosFailure::StorageFailed;
        }
        // ponytail: removed at the end of the request, after the response
        // is sent; a crashed request leaves the file to the system's cleanup.
        register_shutdown_function(static function () use ($path): void {
            @unlink($path);
        });
        $zip = new \ZipArchive();
        if (true !== $zip->open($path, \ZipArchive::OVERWRITE)) {
            $this->logger->error('Photo archive not opened');

            return ArchivePhotosFailure::StorageFailed;
        }
        foreach ($names as $id => $name) {
            // JPEGs are compressed already; storing them is as small and faster.
            if (!$zip->addFile($this->path($id, ImageSize::Original), $name) || !$zip->setCompressionName($name, \ZipArchive::CM_STORE)) {
                $zip->close();
                $this->logger->error('Photo not added to an archive', ['photo' => $id]);

                return ArchivePhotosFailure::StorageFailed;
            }
        }
        if (!$zip->close()) {
            $this->logger->error('Photo archive not written');

            return ArchivePhotosFailure::StorageFailed;
        }

        return $path;
    }
}

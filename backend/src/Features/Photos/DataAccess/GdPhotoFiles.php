<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\DataAccess;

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
        if (!function_exists('imagecreatetruecolor') || !function_exists('imagejpeg') || !function_exists('imagecreatefromjpeg')) {
            return StorePhotoFailure::ProcessingUnavailable;
        }
        $image = $this->decode($sourcePath);
        if (!$image instanceof \GdImage) {
            return $image;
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
            // Written next to the target first and renamed over it, so a
            // reader sees the whole file or none.
            $partial = $target.'.part';
            $scaled = self::scaled($image, $imageSize->longestSide());
            if (null === $scaled || !@imagejpeg($scaled, $partial, self::QUALITY) || !@rename($partial, $target)) {
                @unlink($partial);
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
        [$width, $height] = self::scaledSize($image, ImageSize::Original->longestSide());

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

    /**
     * The decoded image, if it is a JPEG, PNG, or WebP of an accepted
     * size; the type comes from the content, never from the name.
     */
    #[\NoDiscard]
    private function decode(string $sourcePath): \GdImage|StorePhotoFailure
    {
        $type = new \finfo(FILEINFO_MIME_TYPE)->file($sourcePath);
        $dimensions = @getimagesize($sourcePath);
        if (false === $dimensions || $dimensions[0] < 1 || $dimensions[1] < 1) {
            return StorePhotoFailure::UnsupportedImage;
        }
        if (max($dimensions[0], $dimensions[1]) > self::MAX_SIDE) {
            return StorePhotoFailure::TooLarge;
        }
        $image = match ($type) {
            'image/jpeg' => @imagecreatefromjpeg($sourcePath),
            'image/png' => function_exists('imagecreatefrompng') ? @imagecreatefrompng($sourcePath) : false,
            'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($sourcePath) : false,
            default => false,
        };

        return false === $image ? StorePhotoFailure::UnsupportedImage : $image;
    }

    /**
     * The image on white, at most so many pixels on its longer side, or
     * null if GD could not create it.
     *
     * @param positive-int $longestSide
     */
    private static function scaled(\GdImage $image, int $longestSide): ?\GdImage
    {
        [$width, $height] = self::scaledSize($image, $longestSide);
        $scaled = imagecreatetruecolor($width, $height);
        if (false === $scaled) {
            return null;
        }
        // Transparent parts of a PNG or WebP turn white, as JPEG has no alpha.
        $white = imagecolorallocate($scaled, 255, 255, 255);
        if (false === $white) {
            return null;
        }
        imagefill($scaled, 0, 0, $white);
        imagecopyresampled($scaled, $image, 0, 0, 0, 0, $width, $height, imagesx($image), imagesy($image));

        return $scaled;
    }

    /**
     * The width and height of the image scaled to at most so many pixels
     * on its longer side; smaller images keep their size.
     *
     * @param positive-int $longestSide
     *
     * @return array{positive-int, positive-int}
     */
    private static function scaledSize(\GdImage $image, int $longestSide): array
    {
        $width = imagesx($image);
        $height = imagesy($image);
        $ratio = min(1.0, $longestSide / max($width, $height, 1));

        return [max(1, (int) round($width * $ratio)), max(1, (int) round($height * $ratio))];
    }
}

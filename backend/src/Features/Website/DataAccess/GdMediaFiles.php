<?php

declare(strict_types=1);

namespace Kcms\Features\Website\DataAccess;

use Kcms\Core\Images\PublicApi\DecodeImageFailure;
use Kcms\Core\Images\PublicApi\Image;
use Kcms\Core\Result\PublicApi\Unrecoverable;
use Kcms\Features\Website\Domain\Model\ImageSize;
use Kcms\Features\Website\Domain\Model\StoredMedia;
use Kcms\Features\Website\Domain\Ports\DeleteMediaFilesFailure;
use Kcms\Features\Website\Domain\Ports\MediaFiles;
use Kcms\Features\Website\Domain\Ports\StoreMediaFailure;
use Psr\Log\LoggerInterface;

/**
 * The files of the website's images in persistent storage (ADR 019):
 * <directory>/<ab>/<cd>/<id>-small, -medium, and -large, where <ab> and
 * <cd> are the first two hex pairs of the image's UUID, as for photos
 * (ADR 048). GD writes each from the decoded pixels, so no metadata and
 * nothing but the image survives: as PNG if parts of it are transparent,
 * such as in a logo, else as JPEG. A failed file operation is logged here.
 */
final readonly class GdMediaFiles implements MediaFiles
{
    /** An image ID: a UUID in lower-case hex, as the feature generates them. */
    private const string ID = '/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/D';

    /** The longest side accepted; decoding it needs about 64 MB. */
    private const int MAX_SIDE = 4000;

    private const int QUALITY = 82;

    public function __construct(
        private string $directory,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function store(string $id, string $sourcePath): StoredMedia|StoreMediaFailure
    {
        $image = Image::decode($sourcePath, self::MAX_SIDE);
        if ($image instanceof DecodeImageFailure) {
            return match ($image) {
                DecodeImageFailure::ProcessingUnavailable => StoreMediaFailure::ProcessingUnavailable,
                DecodeImageFailure::UnsupportedImage => StoreMediaFailure::UnsupportedImage,
                DecodeImageFailure::TooLarge => StoreMediaFailure::TooLarge,
            };
        }
        $directory = dirname($this->path($id, ImageSize::Large));
        if (!is_dir($directory) && !@mkdir($directory, 0o770, true) && !is_dir($directory)) {
            $this->logger->error('Image directory not created', ['image' => $id]);

            return StoreMediaFailure::StorageFailed;
        }
        $isTransparent = $image->hasTransparency();
        $bytes = 0;
        foreach (ImageSize::cases() as $size) {
            $target = $this->path($id, $size);
            $failure = $isTransparent
                ? $image->writePng($target, $size->longestSide())
                : $image->writeJpeg($target, $size->longestSide(), self::QUALITY);
            if (null !== $failure) {
                $this->logger->error('Image not stored', ['image' => $id, 'size' => $size->name, 'failure' => $failure]);
                foreach (ImageSize::cases() as $written) {
                    @unlink($this->path($id, $written));
                }

                return StoreMediaFailure::StorageFailed;
            }
            clearstatcache(true, $target);
            $bytes += (int) @filesize($target);
        }
        [$width, $height] = $image->scaledSize(ImageSize::Large->longestSide());

        return new StoredMedia($isTransparent ? 'image/png' : 'image/jpeg', $width, $height, $bytes);
    }

    public function path(string $id, ImageSize $size): string
    {
        if (1 !== preg_match(self::ID, $id)) {
            throw new Unrecoverable(sprintf('Image IDs are lower-case UUIDs that the feature generates, but "%s" is not.', $id));
        }
        $suffix = match ($size) {
            ImageSize::Small => 'small',
            ImageSize::Medium => 'medium',
            ImageSize::Large => 'large',
        };

        return sprintf('%s/%s/%s/%s-%s', $this->directory, substr($id, 0, 2), substr($id, 2, 2), $id, $suffix);
    }

    #[\NoDiscard]
    public function delete(string $id): ?DeleteMediaFilesFailure
    {
        $failed = false;
        foreach (ImageSize::cases() as $size) {
            $path = $this->path($id, $size);
            $failed = (is_file($path) && !@unlink($path)) || $failed;
        }
        if ($failed) {
            $this->logger->error('Image files not deleted', ['image' => $id]);

            return DeleteMediaFilesFailure::StorageFailed;
        }

        return null;
    }
}

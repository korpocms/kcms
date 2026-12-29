<?php

declare(strict_types=1);

namespace Kcms\Core\Images\PublicApi;

/**
 * An uploaded image, decoded with GD. Files are written from the decoded
 * pixels only, so no metadata and nothing but the image survives
 * (ADR 048).
 */
final readonly class Image
{
    /** The longest side of the copy that hasTransparency() looks at. */
    private const int SAMPLE_SIDE = 256;

    private function __construct(private \GdImage $pixels) {}

    /**
     * The decoded image, if it is a JPEG, PNG, or WebP of at most so many
     * pixels on its longer side; the type comes from the content, never
     * from the name. Decoding needs about 4 bytes of memory per pixel.
     *
     * @param positive-int $maxSide
     */
    #[\NoDiscard]
    public static function decode(string $sourcePath, int $maxSide): DecodeImageFailure|self
    {
        if (!function_exists('imagecreatetruecolor') || !function_exists('imagejpeg') || !function_exists('imagecreatefromjpeg')) {
            return DecodeImageFailure::ProcessingUnavailable;
        }
        $type = new \finfo(FILEINFO_MIME_TYPE)->file($sourcePath);
        $dimensions = @getimagesize($sourcePath);
        if (false === $dimensions || $dimensions[0] < 1 || $dimensions[1] < 1) {
            return DecodeImageFailure::UnsupportedImage;
        }
        if (max($dimensions[0], $dimensions[1]) > $maxSide) {
            return DecodeImageFailure::TooLarge;
        }
        $pixels = match ($type) {
            'image/jpeg' => @imagecreatefromjpeg($sourcePath),
            'image/png' => function_exists('imagecreatefrompng') ? @imagecreatefrompng($sourcePath) : false,
            'image/webp' => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($sourcePath) : false,
            default => false,
        };

        return false === $pixels ? DecodeImageFailure::UnsupportedImage : new self($pixels);
    }

    /**
     * Writes the image on white as a JPEG of at most so many pixels on its
     * longer side. The directory of the target must exist.
     *
     * @param positive-int $longestSide
     * @param int<0, 100>  $quality
     */
    #[\NoDiscard]
    public function writeJpeg(string $target, int $longestSide, int $quality): ?WriteJpegFailure
    {
        $scaled = $this->scaled($longestSide);
        if (null === $scaled) {
            return WriteJpegFailure::ScalingFailed;
        }
        // Written next to the target first and renamed over it, so a
        // reader sees the whole file or none.
        $partial = $target.'.part';
        if (!@imagejpeg($scaled, $partial, $quality) || !@rename($partial, $target)) {
            @unlink($partial);

            return WriteJpegFailure::StorageFailed;
        }

        return null;
    }

    /**
     * Writes the image with its transparent parts as a PNG of at most so
     * many pixels on its longer side. The directory of the target must
     * exist. For images with transparency only: a photo as PNG is many
     * times larger than as JPEG.
     *
     * @param positive-int $longestSide
     */
    #[\NoDiscard]
    public function writePng(string $target, int $longestSide): ?WritePngFailure
    {
        $scaled = $this->scaledWithAlpha($longestSide);
        if (null === $scaled) {
            return WritePngFailure::ScalingFailed;
        }
        $partial = $target.'.part';
        if (!@imagepng($scaled, $partial) || !@rename($partial, $target)) {
            @unlink($partial);

            return WritePngFailure::StorageFailed;
        }

        return null;
    }

    /**
     * Whether parts of the image are transparent and this server can keep
     * them so. A small copy decides, which blends in transparency of
     * single pixels until it no longer counts.
     */
    public function hasTransparency(): bool
    {
        $sample = function_exists('imagepng') ? $this->scaledWithAlpha(self::SAMPLE_SIDE) : null;
        if (null === $sample) {
            return false;
        }
        for ($y = imagesy($sample) - 1; $y >= 0; --$y) {
            for ($x = imagesx($sample) - 1; $x >= 0; --$x) {
                if (((int) imagecolorat($sample, $x, $y) >> 24 & 0x7F) > 0) {
                    return true;
                }
            }
        }

        return false;
    }

    /**
     * The width and height of the image scaled to at most so many pixels
     * on its longer side; smaller images keep their size.
     *
     * @param positive-int $longestSide
     *
     * @return array{positive-int, positive-int}
     */
    public function scaledSize(int $longestSide): array
    {
        $width = imagesx($this->pixels);
        $height = imagesy($this->pixels);
        $ratio = min(1.0, $longestSide / max($width, $height, 1));

        return [max(1, (int) round($width * $ratio)), max(1, (int) round($height * $ratio))];
    }

    /**
     * @param positive-int $longestSide
     */
    private function scaled(int $longestSide): ?\GdImage
    {
        [$width, $height] = $this->scaledSize($longestSide);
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
        imagecopyresampled($scaled, $this->pixels, 0, 0, 0, 0, $width, $height, imagesx($this->pixels), imagesy($this->pixels));

        return $scaled;
    }

    /**
     * @param positive-int $longestSide
     */
    private function scaledWithAlpha(int $longestSide): ?\GdImage
    {
        [$width, $height] = $this->scaledSize($longestSide);
        $scaled = imagecreatetruecolor($width, $height);
        if (false === $scaled) {
            return null;
        }
        // Copies the alpha of each pixel instead of blending it with the
        // black of the new image.
        imagealphablending($scaled, false);
        imagesavealpha($scaled, true);
        imagecopyresampled($scaled, $this->pixels, 0, 0, 0, 0, $width, $height, imagesx($this->pixels), imagesy($this->pixels));

        return $scaled;
    }
}

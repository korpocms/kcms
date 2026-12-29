<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Images;

use Kcms\Core\Images\PublicApi\DecodeImageFailure;
use Kcms\Core\Images\PublicApi\Image;
use Kcms\Core\Images\PublicApi\WriteJpegFailure;
use Kcms\Core\Images\PublicApi\WritePngFailure;
use Kcms\Tests\Unit\Core\TemporaryDirectory;
use PHPUnit\Framework\Attributes\CoversClass;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 */
#[CoversClass(Image::class)]
final class ImageTest extends TestCase
{
    private TemporaryDirectory $directory;

    protected function setUp(): void
    {
        if (!function_exists('imagecreatetruecolor')) {
            self::markTestSkipped('Images need gd, which this PHP lacks.');
        }
        $this->directory = new TemporaryDirectory();
        mkdir($this->directory->path);
    }

    protected function tearDown(): void
    {
        if (isset($this->directory)) {
            $this->directory->remove();
        }
    }

    public function testAnImageIsScaledDownOnWhite(): void
    {
        $image = Image::decode($this->transparentPng(400, 200), 400);
        self::assertInstanceOf(Image::class, $image);
        $target = $this->directory->path.'/target';

        self::assertNull($image->writeJpeg($target, 100, 85));

        self::assertSame([100, 50], $image->scaledSize(100));
        $info = getimagesize($target);
        self::assertIsArray($info);
        self::assertSame([100, 50, 'image/jpeg'], [$info[0], $info[1], $info['mime']]);
        $written = imagecreatefromjpeg($target);
        self::assertInstanceOf(\GdImage::class, $written);
        self::assertSame(0xFFFFFF, imagecolorat($written, 50, 25));
        self::assertFileDoesNotExist($target.'.part');
    }

    public function testATransparentImageKeepsItsTransparencyAsPng(): void
    {
        $image = Image::decode($this->transparentPng(400, 200), 400);
        self::assertInstanceOf(Image::class, $image);
        $target = $this->directory->path.'/target';

        self::assertTrue($image->hasTransparency());
        self::assertNull($image->writePng($target, 100));

        $info = getimagesize($target);
        self::assertIsArray($info);
        self::assertSame([100, 50, 'image/png'], [$info[0], $info[1], $info['mime']]);
        $written = imagecreatefrompng($target);
        self::assertInstanceOf(\GdImage::class, $written);
        self::assertSame(127, (int) imagecolorat($written, 50, 25) >> 24 & 0x7F);
        self::assertFileDoesNotExist($target.'.part');
        self::assertSame(WritePngFailure::StorageFailed, $image->writePng($this->directory->path.'/missing/target', 4));
    }

    public function testAnOpaqueImageHasNoTransparency(): void
    {
        $opaque = $this->directory->path.'/opaque.jpg';
        $photo = Image::decode($this->transparentPng(40, 20), 400);
        self::assertInstanceOf(Image::class, $photo);
        self::assertNull($photo->writeJpeg($opaque, 40, 85));

        $image = Image::decode($opaque, 400);
        self::assertInstanceOf(Image::class, $image);
        self::assertFalse($image->hasTransparency());
    }

    public function testASmallerImageKeepsItsSize(): void
    {
        $image = Image::decode($this->transparentPng(40, 20), 400);
        self::assertInstanceOf(Image::class, $image);

        self::assertSame([40, 20], $image->scaledSize(100));
    }

    public function testAnImageAboveTheLimitIsRefused(): void
    {
        self::assertSame(DecodeImageFailure::TooLarge, Image::decode($this->transparentPng(20, 41), 40));
    }

    public function testAFileThatIsNoImageIsRefused(): void
    {
        $path = $this->directory->path.'/photo.jpg';
        file_put_contents($path, 'no image');

        self::assertSame(DecodeImageFailure::UnsupportedImage, Image::decode($path, 400));
    }

    public function testAnUnwritableTargetIsReported(): void
    {
        $image = Image::decode($this->transparentPng(4, 4), 400);
        self::assertInstanceOf(Image::class, $image);

        self::assertSame(WriteJpegFailure::StorageFailed, $image->writeJpeg($this->directory->path.'/missing/target', 4, 85));
    }

    /**
     * @param positive-int $width
     * @param positive-int $height
     */
    private function transparentPng(int $width, int $height): string
    {
        $image = imagecreatetruecolor($width, $height);
        self::assertInstanceOf(\GdImage::class, $image);
        imagealphablending($image, false);
        imagesavealpha($image, true);
        $transparent = imagecolorallocatealpha($image, 0, 0, 0, 127);
        self::assertIsInt($transparent);
        imagefilledrectangle($image, 0, 0, $width - 1, $height - 1, $transparent);
        $path = $this->directory->path.'/source.png';
        self::assertTrue(imagepng($image, $path));

        return $path;
    }
}

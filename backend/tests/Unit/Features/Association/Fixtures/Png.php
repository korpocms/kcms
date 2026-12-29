<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Association\Fixtures;

/**
 * Black PNG images of any size, without gd.
 */
final class Png
{
    public static function of(int $width, int $height): string
    {
        $pixels = (string) gzcompress(str_repeat("\0".str_repeat("\0", $width), $height));

        return "\x89PNG\r\n\x1a\n"
            .self::chunk('IHDR', pack('NNCCCCC', $width, $height, 8, 0, 0, 0, 0))
            .self::chunk('IDAT', $pixels)
            .self::chunk('IEND', '');
    }

    private static function chunk(string $type, string $data): string
    {
        return pack('N', strlen($data)).$type.$data.pack('N', crc32($type.$data));
    }
}

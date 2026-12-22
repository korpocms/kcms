<?php

declare(strict_types=1);

namespace Kcms\Core\Http\PublicApi;

/**
 * The largest file the host accepts in one upload: the smaller of PHP's
 * upload_max_filesize and post_max_size. The request carries more than
 * the file, so a file of exactly this size can still exceed
 * post_max_size; the limit is what the UI tells people up front.
 */
final class UploadLimit
{
    /**
     * The limit of this PHP runtime in bytes, PHP_INT_MAX when PHP sets none.
     */
    public static function current(): int
    {
        return self::of((string) ini_get('upload_max_filesize'), (string) ini_get('post_max_size'));
    }

    /**
     * The limit for the two settings in PHP's shorthand, such as "64M".
     * A post_max_size of 0 means no limit; an upload_max_filesize of 0
     * lets no file through.
     */
    public static function of(string $uploadMaxFilesize, string $postMaxSize): int
    {
        $post = self::bytes($postMaxSize);

        return min(self::bytes($uploadMaxFilesize), $post > 0 ? $post : PHP_INT_MAX);
    }

    /**
     * The post_max_size of this PHP runtime in bytes; 0 means no limit.
     */
    public static function postMaxSize(): int
    {
        return self::bytes((string) ini_get('post_max_size'));
    }

    /**
     * Settings are read from PHP's configuration, which PHP has already
     * validated; an unreadable one counts as no limit.
     */
    private static function bytes(string $shorthand): int
    {
        $shorthand = trim($shorthand);

        return 1 === preg_match('/^\d+[KMGkmg]?$/', $shorthand) ? ini_parse_quantity($shorthand) : PHP_INT_MAX;
    }
}

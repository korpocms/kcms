<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Internal;

/**
 * The media types of uploaded files (ADR 040, ADR 041): detected from
 * the content, never taken from the client, and shown in the browser
 * only for types that cannot run scripts there.
 */
final class MediaTypes
{
    /** The type of content finfo cannot name. */
    public const string UNKNOWN = 'application/octet-stream';

    /** The types the browser shows inline; everything else is downloaded. */
    private const array INLINE = ['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp'];

    private function __construct() {}

    /**
     * The media type of the file's content, such as "application/pdf".
     */
    public static function detect(string $path): string
    {
        $type = new \finfo(FILEINFO_MIME_TYPE)->file($path);

        return is_string($type) && 1 === preg_match('~^[a-z0-9][a-z0-9!#$&^_.+-]*/[a-z0-9][a-z0-9!#$&^_.+-]*$~iD', $type) ? strtolower($type) : self::UNKNOWN;
    }

    /**
     * Whether a file of the type is shown in the browser instead of
     * downloaded: only PDF, PNG, JPEG, GIF, and WebP (ADR 041).
     */
    public static function isInline(string $mediaType): bool
    {
        return in_array($mediaType, self::INLINE, true);
    }
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Internal;

use Kcms\Features\Circulars\Domain\Model\Attachment;

/**
 * The rules for the files of a circular (PRD 010): at most 10 files with
 * at most 10 MB together, or less where PHP's upload limit is lower, and
 * no executables or scripts, by name or by content.
 */
final class Attachments
{
    public const int MAX_FILES = 10;

    public const int MAX_TOTAL_BYTES = 10_485_760;

    private const string FALLBACK_NAME = 'Anhang';

    private const string FALLBACK_MEDIA_TYPE = 'application/octet-stream';

    private const array REFUSED_EXTENSIONS = ['exe', 'bat', 'cmd', 'com', 'scr', 'js', 'vbs', 'ps1', 'msi', 'jar'];

    private const array REFUSED_MEDIA_TYPES = [
        'application/x-dosexec',
        'application/x-msdownload',
        'application/x-executable',
        'application/x-mach-binary',
        'application/x-sharedlib',
        'application/java-archive',
    ];

    private function __construct() {}

    /**
     * @param list<AttachmentFile> $files
     * @param int                  $maxTotalBytes the limit of the files together
     *
     * @return CheckAttachmentsFailure|list<Attachment>
     */
    #[\NoDiscard]
    public static function check(array $files, int $maxTotalBytes): array|CheckAttachmentsFailure
    {
        if (count($files) > self::MAX_FILES) {
            return CheckAttachmentsFailure::TooMany;
        }
        $total = array_sum(array_map(static fn (AttachmentFile $file): int => strlen($file->content), $files));
        if ($total > $maxTotalBytes) {
            return CheckAttachmentsFailure::TooLarge;
        }
        $detector = new \finfo(FILEINFO_MIME_TYPE);
        $attachments = [];
        foreach ($files as $file) {
            $name = self::name($file->name);
            $extension = strtolower(pathinfo(rtrim($name, '. '), PATHINFO_EXTENSION));
            $mediaType = $detector->buffer($file->content);
            $mediaType = is_string($mediaType) && '' !== $mediaType ? $mediaType : self::FALLBACK_MEDIA_TYPE;
            if (in_array($extension, self::REFUSED_EXTENSIONS, true) || in_array($mediaType, self::REFUSED_MEDIA_TYPES, true)) {
                return CheckAttachmentsFailure::Refused;
            }
            $attachments[] = new Attachment($name, $mediaType, $file->content);
        }

        return $attachments;
    }

    /**
     * The last segment of the name the browser sent, without control
     * characters.
     */
    private static function name(string $clientName): string
    {
        $segments = explode('/', str_replace('\\', '/', $clientName));
        $name = trim(preg_replace('/[\x00-\x1F\x7F]/u', '', end($segments)) ?? '');

        return in_array($name, ['', '.', '..'], true) ? self::FALLBACK_NAME : $name;
    }
}

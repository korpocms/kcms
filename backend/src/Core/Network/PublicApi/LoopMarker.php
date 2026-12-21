<?php

declare(strict_types=1);

namespace Kcms\Core\Network\PublicApi;

/**
 * The runtime marker of ADR 024: every outgoing request carries the
 * instance's marker in a header, and the kernel answers incoming requests
 * that carry it with 508 Loop Detected, so a loopback fails fast instead
 * of deadlocking the PHP workers.
 *
 * The marker identifies the installation by its data directory. It is not
 * a secret: whoever sends it only gets their own request rejected.
 */
final class LoopMarker
{
    public const string HEADER = 'X-Kcms-Loop';

    private function __construct() {}

    public static function forDataDirectory(string $dataDirectory): string
    {
        return substr(hash('sha256', 'kcms-loop-marker:'.$dataDirectory), 0, 32);
    }

    /**
     * Whether the header value of an incoming request is this
     * installation's marker.
     */
    public static function isOwn(?string $headerValue, string $dataDirectory): bool
    {
        return null !== $headerValue && hash_equals(self::forDataDirectory($dataDirectory), trim($headerValue));
    }
}

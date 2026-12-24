<?php

declare(strict_types=1);

namespace Kcms\Core\Performance\PublicApi;

/**
 * When a request started, as Unix time in seconds with fractions
 * (ADR 045).
 */
final readonly class RequestStart
{
    public function __construct(public float $unixSeconds) {}

    /**
     * The start the web server stamped in REQUEST_TIME_FLOAT before any
     * PHP code ran, so the duration includes loading the code. Without a
     * valid stamp, the request starts now.
     *
     * @param array<array-key, mixed> $server the $_SERVER array
     */
    public static function fromServer(array $server): self
    {
        $stamp = $server['REQUEST_TIME_FLOAT'] ?? null;

        return new self(is_float($stamp) && $stamp > 0.0 ? $stamp : microtime(true));
    }
}

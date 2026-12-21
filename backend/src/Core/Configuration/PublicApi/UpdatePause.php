<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

/**
 * The state of the update pause (ADR 018), from the pause file in tmp/.
 */
final readonly class UpdatePause
{
    /**
     * @param null|int    $retryAfter while an update pauses the installation, the seconds after which clients should retry; null when there is no pause
     * @param null|string $verifying  the ID of the update whose new code is active and waits for the health check of the first request on it (ADR 017); null if there is no pause or the pause is still before the switch
     */
    public function __construct(
        public ?int $retryAfter = null,
        public ?string $verifying = null,
    ) {}
}

<?php

declare(strict_types=1);

namespace Kcms\Core\Network\PublicApi;

use Kcms\Core\Network\Internal\RequestFailed;

/**
 * An outgoing request that was refused before it was sent, or that did
 * not produce a usable response. The message names the reason for the
 * log and never contains response bodies.
 */
final class NetworkFailed extends \RuntimeException
{
    public static function fromInternal(RequestFailed $failed): self
    {
        return $failed->refused ? self::refused($failed->getMessage()) : self::unreachable($failed->getMessage());
    }

    /**
     * The target is not allowed: not HTTPS, the instance itself, a
     * non-public address, or a redirect to another origin (ADR 024).
     */
    public static function refused(string $reason): self
    {
        return new self('Request refused: '.$reason);
    }

    /**
     * The request was sent but failed: DNS, connection, TLS, timeout, an
     * error status, or a body larger than allowed.
     */
    public static function unreachable(string $reason): self
    {
        return new self('Request failed: '.$reason);
    }
}

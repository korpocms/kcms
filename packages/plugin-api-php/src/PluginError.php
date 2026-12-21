<?php

declare(strict_types=1);

namespace Kcms\PluginApi;

/**
 * An error response of a plugin operation, sent as problem details
 * (ADR 032). The detail is for people and must not contain internals.
 */
class PluginError extends \RuntimeException
{
    /**
     * @param int      $status       400, 401, 403, 404, 409, or 422
     * @param null|int $businessCode the plugin's business error code; only with status 422
     */
    public function __construct(
        public readonly int $status,
        string $detail,
        public readonly ?int $businessCode = null,
    ) {
        if (!in_array($status, [400, 401, 403, 404, 409, 422], true)) {
            throw new \InvalidArgumentException(sprintf('A plugin error cannot have the status %d.', $status));
        }
        if (null !== $businessCode && 422 !== $status) {
            throw new \InvalidArgumentException('Only business errors (422) carry a code.');
        }
        parent::__construct($detail);
    }

    public static function badRequest(string $detail): self
    {
        return new self(400, $detail);
    }

    public static function businessError(int $code, string $detail): self
    {
        return new self(422, $detail, $code);
    }
}

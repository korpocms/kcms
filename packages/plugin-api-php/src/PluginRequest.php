<?php

declare(strict_types=1);

namespace Kcms\PluginApi;

/**
 * A request to one of the plugin's API operations.
 */
final readonly class PluginRequest
{
    /**
     * @param array<string, mixed> $body   the JSON object of the request body, decoded; the handler validates it
     * @param null|string          $userId an opaque reference to the calling user, or null for a visitor without a session
     */
    public function __construct(
        public array $body,
        public ?string $userId,
    ) {}

    public function isAnonymous(): bool
    {
        return null === $this->userId;
    }
}

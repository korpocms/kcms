<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Mail;

/**
 * The state of reset.latte, the mail with the link that replaces the
 * password of an account.
 */
final readonly class ResetMailState
{
    /**
     * @param string $validUntil when the link stops working, as text in the instance's time zone
     */
    public function __construct(
        public string $displayName,
        public string $url,
        public string $validUntil,
    ) {}
}

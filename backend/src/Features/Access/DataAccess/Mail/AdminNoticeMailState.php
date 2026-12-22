<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Mail;

/**
 * The state of admin-notice.latte, which tells the account holder that
 * someone created a reset link for the account.
 */
final readonly class AdminNoticeMailState
{
    /**
     * @param string $issuerName the display name of the one who created the link
     * @param string $issuedAt   when, as text in the instance's time zone
     */
    public function __construct(
        public string $displayName,
        public string $issuerName,
        public string $issuedAt,
    ) {}
}

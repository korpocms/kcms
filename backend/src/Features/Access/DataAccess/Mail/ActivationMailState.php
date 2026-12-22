<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess\Mail;

/**
 * The state of activation.latte, the mail with the link that sets the
 * first password of an account.
 */
final readonly class ActivationMailState
{
    /**
     * @param string $validUntil when the link stops working, as text in the instance's time zone
     * @param string $email      the address the account logs in with
     * @param string $forgotUrl  the page that sends a new link once this one expired
     */
    public function __construct(
        public string $displayName,
        public string $url,
        public string $validUntil,
        public string $email,
        public string $forgotUrl,
    ) {}
}

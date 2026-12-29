<?php

declare(strict_types=1);

namespace Kcms\Features\Website\DataAccess\Mail;

/**
 * The state of contact-message.latte, a message from the contact form.
 */
final readonly class ContactMessageMailState
{
    /**
     * @param string $phone     empty if the visitor gave none
     * @param string $pageTitle the page whose form was used
     */
    public function __construct(
        public string $name,
        public string $email,
        public string $phone,
        public string $message,
        public string $pageTitle,
    ) {}
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * What a visitor sent with the contact form, unchecked.
 */
final readonly class ContactInput
{
    /**
     * @param string      $honeypot      a field that people do not see and leave empty
     * @param string      $token         from WebsiteFacade::openContactForm()
     * @param null|string $clientAddress the connecting address (REMOTE_ADDR), never a proxy header
     */
    public function __construct(
        public string $name,
        public string $email,
        public string $phone,
        public string $message,
        public string $honeypot,
        public string $token,
        public ?string $clientAddress,
    ) {}
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * What the contact form needs from the settings of the website.
 */
final readonly class ContactSettings
{
    /**
     * @param null|string $email   who gets the messages, null while none is set; never shown to visitors
     * @param string      $formKey signs the time a form was shown
     */
    public function __construct(
        public ?string $email,
        #[\SensitiveParameter]
        public string $formKey,
    ) {}
}

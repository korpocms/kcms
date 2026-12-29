<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * One field of the contact form.
 */
final readonly class ContactFieldState
{
    /**
     * @param string      $id    unique on the page
     * @param null|string $error what to correct
     */
    public function __construct(
        public string $id,
        public string $value,
        public ?string $error,
        public bool $hasFocus,
    ) {}
}

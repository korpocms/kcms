<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * The settings of the whole site.
 */
final readonly class SiteSettingsView
{
    /**
     * @param null|string $homepageId   the page at "/", null until one is chosen
     * @param null|string $contactEmail who gets the messages of the contact form, null while nobody does
     */
    public function __construct(
        public ?string $homepageId,
        public ?string $contactEmail,
    ) {}
}

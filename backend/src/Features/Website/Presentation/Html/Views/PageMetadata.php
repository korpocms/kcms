<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * What the head of a page tells search engines and social networks (ADR 021).
 */
final readonly class PageMetadata
{
    /**
     * @param null|string           $description       null while none is set
     * @param string                $socialTitle       the title of a shared link
     * @param null|string           $socialDescription the description of a shared link, null while none is set
     * @param null|string           $siteName          the name of the association, null while none is set
     * @param null|string           $canonicalUrl      the one address of the page, null while the installation has no main address
     * @param null|SocialImageState $image             the image of a shared link, null while none is set or the installation has no main address
     */
    public function __construct(
        public ?string $description,
        public string $socialTitle,
        public ?string $socialDescription,
        public ?string $siteName,
        public ?string $canonicalUrl,
        public ?SocialImageState $image,
    ) {}
}

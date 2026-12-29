<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * The page image that a shared link shows.
 */
final readonly class SocialImage
{
    /**
     * @param string $alt          the alternative text
     * @param bool   $isDecorative whether the image tells nothing that the page does not say
     */
    public function __construct(
        public string $id,
        public string $alt,
        public bool $isDecorative,
    ) {}
}

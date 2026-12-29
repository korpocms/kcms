<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * The image that a social network shows with a shared link.
 */
final readonly class SocialImageState
{
    /**
     * @param string $url absolute, as social networks require
     * @param string $alt empty for a decorative image
     */
    public function __construct(
        public string $url,
        public int $width,
        public int $height,
        public string $alt,
    ) {}
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\PublicApi;

/**
 * The value of an image field, as stored; the image may be deleted.
 */
final readonly class ImageValue
{
    /**
     * @param null|string $id           null while no image is chosen
     * @param string      $alt          the alternative text
     * @param bool        $isDecorative whether the image tells nothing that the page does not say
     */
    public function __construct(
        public ?string $id,
        public string $alt,
        public bool $isDecorative,
    ) {}
}

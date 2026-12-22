<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\PublicApi;

/**
 * An attachment as the writer added it.
 */
final readonly class CircularFile
{
    /**
     * @param string $name the file name the browser sent; any text
     */
    public function __construct(
        public string $name,
        public string $content,
    ) {}
}

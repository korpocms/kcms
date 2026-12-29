<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * A link with its label, such as a button. The value is {label, pageId,
 * url}: it leads to a page of the website or to another address that
 * LinkAddress accepts, and is empty without a label and a target.
 */
final readonly class LinkField implements Field
{
    public function __construct(
        public string $name,
        public string $label,
        public bool $isRequired = false,
    ) {}
}

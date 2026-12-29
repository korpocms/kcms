<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * The content of a page: its title and its rendered blocks.
 */
final readonly class PageState
{
    /**
     * @param null|string     $title  null if the first block has the heading of the page
     * @param list<null|Html> $blocks null for a block that a preview reports as failed
     */
    public function __construct(
        public ?string $title,
        public array $blocks,
    ) {}
}

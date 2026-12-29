<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * The content of a page: its title and its rendered blocks.
 */
final readonly class PageState
{
    /**
     * @param list<Html> $blocks
     */
    public function __construct(
        public string $title,
        public array $blocks,
    ) {}
}

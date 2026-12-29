<?php

declare(strict_types=1);

namespace Kcms\Core\Rendering\PublicApi;

use Latte\Runtime\HtmlStringable;

/**
 * Finished, safe HTML, such as a rendered block. Templates print it as it
 * is, without |noescape (ADR 028). Only HtmlRenderer and MarkdownRenderer
 * create it; nothing else may, because its text is never escaped again.
 */
final readonly class Html implements HtmlStringable
{
    /**
     * @internal for the renderers of core Rendering
     */
    public function __construct(private string $html) {}

    public function __toString(): string
    {
        return $this->html;
    }
}

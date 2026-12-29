<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * The contact block. Without a form, a thank-you, and a note it shows
 * nothing.
 */
final readonly class ContactBlockState
{
    /**
     * @param string      $anchor     the ID of the block on the page
     * @param bool        $isSent     whether the thank-you replaces the form
     * @param null|string $editorNote tells editors why visitors do not see the block
     */
    public function __construct(
        public string $anchor,
        public ?string $title,
        public ?Html $text,
        public bool $isSent,
        public ?ContactFormState $form,
        public ?string $editorNote,
    ) {}
}

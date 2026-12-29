<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * The frame every public page shares (ADR 021).
 */
final readonly class LayoutState
{
    /**
     * @param string               $documentTitle the title of the browser tab
     * @param string               $siteName      names the site in the header
     * @param bool                 $isIndexed     whether search engines may list the page
     * @param bool                 $isPreview     whether an editor sees the draft of a page
     * @param list<NavigationItem> $navigation
     * @param null|PageMetadata    $metadata      null for a document that is no published page
     */
    public function __construct(
        public string $documentTitle,
        public string $siteName,
        public bool $isIndexed,
        public bool $isPreview,
        public Html $content,
        public array $navigation,
        public ?PageMetadata $metadata,
    ) {}
}

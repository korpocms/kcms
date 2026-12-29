<?php

declare(strict_types=1);

namespace Kcms\Features\Pages\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Unprotected;
use Kcms\Features\Pages\Domain\Internal\Assembly\PagesAssembly;
use Kcms\Features\Pages\Domain\Internal\PublishedFailure as InternalPublishedFailure;
use Kcms\Features\Pages\Domain\Model\Block;
use Psr\Log\LoggerInterface;

/**
 * The public pages of the association (PRD 001, ADR 022). Every published
 * page is public.
 */
final class PagesFacade
{
    private ?PagesAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly LoggerInterface $logger,
    ) {}

    /**
     * The published page at the address below the root, or the homepage
     * for null. It is public: it is what every visitor sees.
     */
    #[Unprotected]
    #[\NoDiscard]
    public function published(?string $slug): PublishedFailure|PublishedPage
    {
        $published = $this->assembly()->pages()->published($slug);
        if ($published instanceof InternalPublishedFailure) {
            return match ($published) {
                InternalPublishedFailure::NotFound => PublishedFailure::NotFound,
                InternalPublishedFailure::ContentUnreadable => PublishedFailure::ContentUnreadable,
                InternalPublishedFailure::DatabaseFailed => PublishedFailure::DatabaseFailed,
            };
        }

        return new PublishedPage(
            $published->slug->value,
            $published->isHomepage,
            $published->revision->title,
            array_map(static fn (Block $block): PageBlock => new PageBlock($block->id, $block->type, new BlockValues($block->attributes)), $published->revision->blocks),
        );
    }

    private function assembly(): PagesAssembly
    {
        return $this->assembly ??= new PagesAssembly($this->persistence, $this->logger);
    }
}

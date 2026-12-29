<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * An immutable snapshot of a page's content (ADR 022). The newest one is
 * the draft.
 */
final readonly class Revision
{
    /**
     * @param int         $number   counts the revisions of the page from 1
     * @param string      $authorId the account that saved it
     * @param list<Block> $blocks
     */
    public function __construct(
        public string $id,
        public string $pageId,
        public int $number,
        public string $authorId,
        public \DateTimeImmutable $createdAt,
        public string $title,
        public array $blocks,
        public Seo $seo = new Seo(),
    ) {}
}

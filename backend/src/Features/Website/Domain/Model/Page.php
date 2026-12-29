<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * The identity of a page (ADR 022). Its content lies in its revisions.
 */
final readonly class Page
{
    /**
     * @param null|string $publishedRevisionId the revision visitors see, null while it is not published
     */
    public function __construct(
        public string $id,
        public Slug $slug,
        public ?string $publishedRevisionId,
        public \DateTimeImmutable $createdAt,
    ) {}
}

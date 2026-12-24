<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * The content of a directory, or the roots, that the principal may see.
 */
final readonly class ListingView
{
    /**
     * @param null|DirectoryView $directory null for the list of roots
     * @param list<EntryView>    $entries   directories first, then files, each by name
     */
    public function __construct(
        public ?DirectoryView $directory,
        public array $entries,
    ) {}
}

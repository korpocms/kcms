<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\PublicApi;

/**
 * What a path of names leads to: an entry the principal may read, or
 * without names the level above the top folders, which is no entry.
 */
final readonly class EntryAt
{
    /**
     * @param null|EntryView $entry null for the level above the top folders
     */
    public function __construct(public ?EntryView $entry) {}
}

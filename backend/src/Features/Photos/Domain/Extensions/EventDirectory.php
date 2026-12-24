<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Extensions;

/**
 * The events that photos belong to, which another feature owns (ADR 048).
 * App implements it with that feature's facade.
 */
interface EventDirectory
{
    /**
     * Every event the caller may see, newest first, by ID. An event the
     * caller may not see is left out like a missing one (ADR 039).
     *
     * @return array<string, DirectoryEvent>|EventDirectoryFailure
     */
    #[\NoDiscard]
    public function visibleEvents(): array|EventDirectoryFailure;
}

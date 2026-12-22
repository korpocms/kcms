<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Extensions;

/**
 * The names of the accounts that created and changed nodes (ADR 040),
 * which another feature owns. App/Workflows implements it. Every
 * logged-in caller may read them.
 */
interface PersonNames
{
    /**
     * @param list<string> $userRefs
     *
     * @return array<string, string>|NamesOfFailure the name by account reference; every reference is named,
     *                                              an unknown one with a placeholder
     */
    #[\NoDiscard]
    public function namesOf(array $userRefs): array|NamesOfFailure;
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Photos\Domain\Extensions;

/**
 * The names of the accounts that uploaded photos, which another feature
 * owns. App implements it. Every logged-in caller may read them.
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

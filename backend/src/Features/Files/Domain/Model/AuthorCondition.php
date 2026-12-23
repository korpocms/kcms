<?php

declare(strict_types=1);

namespace Kcms\Features\Files\Domain\Model;

/**
 * A condition on a person of a node: one of the accounts, or, negated,
 * none of them.
 */
final readonly class AuthorCondition
{
    /**
     * @param non-empty-list<string> $userRefs
     */
    public function __construct(
        public AuthorField $field,
        public array $userRefs,
        public bool $negated = false,
    ) {}
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\PublicApi;

/**
 * A filter of an assignment search, such as `mitglied:Weber`: an
 * assignment matches when it matches any of the values, or, if negated
 * (`-mitglied:Weber`), none of them.
 */
final readonly class NameFilter
{
    /**
     * @param list<string> $values
     */
    public function __construct(
        public array $values,
        public bool $negated = false,
    ) {}
}

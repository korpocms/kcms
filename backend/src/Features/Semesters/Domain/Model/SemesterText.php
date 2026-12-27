<?php

declare(strict_types=1);

namespace Kcms\Features\Semesters\Domain\Model;

/**
 * One query text of a semester search with its other spellings: a name
 * matches if one of the word starts starts a word of it or one of the
 * contained texts occurs anywhere in it.
 */
final readonly class SemesterText
{
    /**
     * @param list<string> $wordStarts
     * @param list<string> $contains
     */
    public function __construct(
        public array $wordStarts = [],
        public array $contains = [],
    ) {}

    /**
     * Every spelling, word starts first.
     *
     * @return list<string>
     */
    public function spellings(): array
    {
        return [...$this->wordStarts, ...$this->contains];
    }
}

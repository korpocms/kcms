<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Ports;

/**
 * Which members a search finds (ADR 044): every word occurs in the full
 * name ("First Last") or the nickname, no excluded word occurs in
 * either, the status today meets the condition, and those who left or
 * died by today count only with includesFormer. Words are raw text as
 * typed; a phrase is one word with spaces.
 */
final readonly class MemberFilter
{
    /**
     * @param list<string> $words
     * @param list<string> $excluded
     * @param string       $today    YYYY-MM-DD in the time zone of the instance
     */
    public function __construct(
        public array $words,
        public array $excluded,
        public ?MemberStatusCondition $status,
        public string $today,
        public bool $includesFormer,
    ) {}

    /**
     * The same filter without its words, for the guess pass.
     */
    public function withoutWords(): self
    {
        return new self([], $this->excluded, $this->status, $this->today, $this->includesFormer);
    }
}

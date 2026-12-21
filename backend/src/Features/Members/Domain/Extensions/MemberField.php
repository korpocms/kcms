<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\Extensions;

/**
 * One field about a member. The pattern is a regular expression without
 * delimiters that PHP and JavaScript read alike; the editor uses it and
 * the limits only to warn early, the providing feature decides. required
 * applies within the feature's own data, never to every member.
 */
final readonly class MemberField
{
    public function __construct(
        public string $key,
        public string $label,
        public MemberFieldType $type,
        public bool $required,
        public int $maxLength,
        public ?string $pattern,
        public ?string $hint,
        public ?string $value,
    ) {}
}

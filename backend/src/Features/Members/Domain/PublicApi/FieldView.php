<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Domain\PublicApi;

/**
 * One field about a member. The type is text, number, date, email, or
 * url; the pattern and limits only let the editor warn early. The
 * rejection details explain why the feature refuses a malformed value or
 * one another member has.
 */
final readonly class FieldView
{
    public function __construct(
        public string $key,
        public string $label,
        public string $type,
        public bool $required,
        public int $maxLength,
        public ?string $pattern,
        public ?string $hint,
        public ?string $value,
        public string $malformedDetail,
        public ?string $takenDetail,
    ) {}
}

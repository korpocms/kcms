<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * The address of a page below the root, such as "ueber-uns" (ADR 021):
 * lower-case ASCII letters, digits, and inner hyphens.
 */
final readonly class Slug
{
    public const int MAX_LENGTH = 100;

    /** The first path segments that never belong to a page (ADR 021). */
    private const array RESERVED = ['api', 'app', 'content', 'dav', 'feeds'];

    private function __construct(public string $value) {}

    #[\NoDiscard]
    public static function parse(string $input): ParseSlugFailure|self
    {
        if (1 !== preg_match('/^[a-z0-9]+(?:-[a-z0-9]+)*$/D', $input)) {
            return ParseSlugFailure::Malformed;
        }
        if (strlen($input) > self::MAX_LENGTH) {
            return ParseSlugFailure::TooLong;
        }

        return in_array($input, self::RESERVED, true) ? ParseSlugFailure::Reserved : new self($input);
    }
}

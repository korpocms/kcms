<?php

declare(strict_types=1);

namespace Kcms\Features\Omnisearch\Domain\Extensions;

/**
 * A line under a result's title, as data the app formats in the user's
 * language: a text such as a name, a day, a period of two days, or a
 * flag.
 */
final readonly class SearchDetail
{
    private function __construct(
        public DetailType $type,
        /**
         * The text; a day YYYY-MM-DD; a period "YYYY-MM-DD/YYYY-MM-DD"
         * whose end is empty while open; or the flag's value.
         */
        public string $value,
    ) {}

    public static function text(string $text): self
    {
        return new self(DetailType::Text, $text);
    }

    /** A day of the form YYYY-MM-DD. */
    public static function date(string $day): self
    {
        return new self(DetailType::Date, $day);
    }

    /** The days from from to to, each YYYY-MM-DD; to is null while open. */
    public static function period(string $from, ?string $to): self
    {
        return new self(DetailType::Period, $from.'/'.($to ?? ''));
    }

    public static function flag(DetailFlag $flag): self
    {
        return new self(DetailType::Flag, $flag->value);
    }
}

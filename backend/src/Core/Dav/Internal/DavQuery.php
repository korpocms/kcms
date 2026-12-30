<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\Internal;

/**
 * Which items of a collection a query asks for. Apps take what is missing
 * in the answer for deleted and what is in it for matching, so a condition
 * is either met exactly or refused, never ignored.
 *
 * Address books support no condition. Calendars support those that apps
 * send (RFC 4791, section 9.7): the component of the items, with or
 * without a time range, and components that no item has.
 */
final readonly class DavQuery
{
    private const string TIME_RANGE = DavXml::CALDAV.'time-range';

    private function __construct(
        private bool $matchesNothing = false,
        private ?\DateTimeImmutable $from = null,
        private ?\DateTimeImmutable $to = null,
    ) {}

    /**
     * @param list<DavElement> $filter the content of the filter element, empty without conditions
     */
    #[\NoDiscard]
    public static function parse(CollectionType $type, array $filter): ParseQueryFailure|self
    {
        if ([] === $filter) {
            return new self();
        }
        if (null === $type->component) {
            return ParseQueryFailure::Unsupported;
        }
        $calendar = $filter[0];
        if (1 !== count($filter) || 'VCALENDAR' !== self::componentOf($calendar)) {
            return ParseQueryFailure::Malformed;
        }
        if ([] === $calendar->children) {
            return new self();
        }
        $condition = $calendar->children[0];
        if (1 !== count($calendar->children) || DavXml::CALDAV.'comp-filter' !== $condition->name) {
            return ParseQueryFailure::Unsupported;
        }
        $component = self::componentOf($condition);

        return match ($component) {
            null => ParseQueryFailure::Malformed,
            $type->component => self::ofRange($condition->children),
            // Every item has a time zone, which no app asks for.
            'VTIMEZONE' => ParseQueryFailure::Unsupported,
            default => self::ofAbsentComponent($condition->children),
        };
    }

    /**
     * Whether the query asks for an item with the time. One without a
     * time, whose start and end are null, matches every time range.
     *
     * @param ?\DateTimeImmutable $end the first moment after the item
     */
    public function matches(?\DateTimeImmutable $start, ?\DateTimeImmutable $end): bool
    {
        if ($this->matchesNothing) {
            return false;
        }
        if (null === $start || null === $end) {
            return true;
        }

        // RFC 4791, section 9.9. An event without a duration also matches
        // a range that begins with it.
        return (null === $this->to || $start < $this->to)
            && (null === $this->from || $end > $this->from || $start >= $this->from);
    }

    /**
     * The query for the items' own component.
     *
     * @param list<DavElement> $conditions
     */
    #[\NoDiscard]
    private static function ofRange(array $conditions): ParseQueryFailure|self
    {
        if ([] === $conditions) {
            return new self();
        }
        if (1 !== count($conditions) || self::TIME_RANGE !== $conditions[0]->name) {
            return ParseQueryFailure::Unsupported;
        }

        return self::inRange($conditions[0]);
    }

    /**
     * The query for the items in the time range, which has a start, an
     * end, or both.
     */
    #[\NoDiscard]
    private static function inRange(DavElement $range): ParseQueryFailure|self
    {
        $from = self::time($range, 'start');
        $to = self::time($range, 'end');
        if (false === $from || false === $to || (null === $from && null === $to)) {
            return ParseQueryFailure::Malformed;
        }

        return null !== $from && null !== $to && $to <= $from ? ParseQueryFailure::Malformed : new self(from: $from, to: $to);
    }

    /**
     * The query for a component that no item has, such as VTODO. Nothing
     * meets its conditions either, except that it is absent.
     *
     * @param list<DavElement> $conditions
     */
    #[\NoDiscard]
    private static function ofAbsentComponent(array $conditions): ParseQueryFailure|self
    {
        foreach ($conditions as $condition) {
            if (DavXml::CALDAV.'is-not-defined' === $condition->name) {
                return ParseQueryFailure::Unsupported;
            }
            if (self::TIME_RANGE === $condition->name && self::inRange($condition) instanceof ParseQueryFailure) {
                return ParseQueryFailure::Malformed;
            }
        }

        return new self(matchesNothing: true);
    }

    /**
     * The name of the component a comp-filter asks for, or null if the
     * element is none.
     */
    private static function componentOf(DavElement $element): ?string
    {
        $name = $element->attributes['name'] ?? '';

        return DavXml::CALDAV.'comp-filter' === $element->name && '' !== $name ? strtoupper($name) : null;
    }

    /**
     * The UTC time in the attribute, null without one, or false if it has
     * another form.
     */
    private static function time(DavElement $range, string $attribute): \DateTimeImmutable|false|null
    {
        $value = $range->attributes[$attribute] ?? null;
        if (null === $value) {
            return null;
        }
        if (1 !== preg_match('/^\d{8}T\d{6}Z$/D', $value)) {
            return false;
        }
        $time = \DateTimeImmutable::createFromFormat('!Ymd\THis\Z', $value, new \DateTimeZone('UTC'));

        // PHP turns a 31st of February into a day in March.
        return false !== $time && $time->format('Ymd\THis\Z') === $value ? $time : false;
    }
}

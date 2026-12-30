<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\Internal;

use Sabre\Xml\ParseException;
use Sabre\Xml\Reader;
use Sabre\Xml\Service;

/**
 * Reads and writes the XML of WebDAV (RFC 4918), CardDAV (RFC 6352), and
 * CalDAV (RFC 4791) through sabre/xml. Element names are in Clark
 * notation.
 *
 * @phpstan-type Value null|string|array<int|string, mixed>
 */
final class DavXml
{
    public const string CONTENT_TYPE = 'application/xml; charset=utf-8';

    public const string DAV = '{DAV:}';

    public const string CARDDAV = '{urn:ietf:params:xml:ns:carddav}';

    public const string CALDAV = '{urn:ietf:params:xml:ns:caldav}';

    public const string CALENDARSERVER = '{http://calendarserver.org/ns/}';

    private const array PREFIXES = [
        'DAV:' => 'd',
        'urn:ietf:params:xml:ns:carddav' => 'card',
        'urn:ietf:params:xml:ns:caldav' => 'cal',
        'http://calendarserver.org/ns/' => 'cs',
    ];

    private function __construct() {}

    /**
     * Reads the body of a request. A document type is refused before its
     * content is read, so no entity is ever resolved.
     */
    #[\NoDiscard]
    public static function parse(string $body): DavBody|ParseFailure
    {
        if ('' === $body) {
            return ParseFailure::Malformed;
        }
        $reader = new Service()->getReader();
        $previous = libxml_use_internal_errors(true);
        libxml_clear_errors();

        try {
            $reader->XML($body, null, LIBXML_NONET);
            while (Reader::ELEMENT !== $reader->nodeType) {
                if (!$reader->read()) {
                    return ParseFailure::Malformed;
                }
                if (Reader::DOC_TYPE === $reader->nodeType) {
                    return ParseFailure::DocumentType;
                }
            }
            $root = $reader->parse();
            // sabre/xml stops after the root element; what follows it must be XML too.
            while ($reader->read()) {
                continue;
            }
            if ([] !== libxml_get_errors()) {
                return ParseFailure::Malformed;
            }
        } catch (ParseException) {
            return ParseFailure::Malformed;
        } finally {
            libxml_clear_errors();
            libxml_use_internal_errors($previous);
        }

        return is_string($root['name'] ?? null) ? self::bodyOf($root['name'], self::children($root['value'] ?? null)) : ParseFailure::Malformed;
    }

    /**
     * A 207 body with one response per resource.
     *
     * @param list<array<string, mixed>> $responses from properties() and missing()
     */
    public static function multistatus(array $responses): string
    {
        return self::write(self::DAV.'multistatus', $responses);
    }

    /**
     * The response of a resource with its properties and the names of the
     * requested ones it does not have.
     *
     * @param array<string, Value> $found   by name
     * @param list<string>         $unknown
     *
     * @return array<string, mixed>
     */
    public static function properties(string $href, array $found, array $unknown): array
    {
        $parts = [[self::DAV.'href' => $href]];
        if ([] !== $found || [] === $unknown) {
            $parts[] = self::propstat($found, 'HTTP/1.1 200 OK');
        }
        if ([] !== $unknown) {
            $parts[] = self::propstat(array_fill_keys($unknown, null), 'HTTP/1.1 404 Not Found');
        }

        return ['name' => self::DAV.'response', 'value' => $parts];
    }

    /**
     * The response of a requested resource that does not exist.
     *
     * @return array<string, mixed>
     */
    public static function missing(string $href): array
    {
        return ['name' => self::DAV.'response', 'value' => [self::DAV.'href' => $href, self::DAV.'status' => 'HTTP/1.1 404 Not Found']];
    }

    /**
     * An error body that names the condition the request does not meet
     * (RFC 4918, section 16).
     *
     * @param Value $detail
     */
    public static function error(string $condition, array|string|null $detail = null): string
    {
        return self::write(self::DAV.'error', [$condition => $detail]);
    }

    /**
     * @param array<string, Value> $properties by name
     *
     * @return array<string, mixed>
     */
    private static function propstat(array $properties, string $status): array
    {
        return ['name' => self::DAV.'propstat', 'value' => [self::DAV.'prop' => $properties, self::DAV.'status' => $status]];
    }

    /**
     * @param array<int|string, mixed> $content
     */
    private static function write(string $root, array $content): string
    {
        $service = new Service();
        $service->namespaceMap = self::PREFIXES;

        return $service->write($root, $content);
    }

    /**
     * @param list<array{string, mixed}> $children
     */
    private static function bodyOf(string $root, array $children): DavBody
    {
        $properties = null;
        $namesOnly = false;
        $hrefs = [];
        $filter = [];
        foreach ($children as [$name, $value]) {
            if (self::DAV.'prop' === $name) {
                $properties = array_values(array_unique(array_column(self::children($value), 0)));
            } elseif (self::DAV.'propname' === $name) {
                $namesOnly = true;
            } elseif (self::DAV.'href' === $name && is_string($value)) {
                $hrefs[] = trim($value);
            } elseif (self::CARDDAV.'filter' === $name || self::CALDAV.'filter' === $name) {
                $filter = [...$filter, ...self::elements($value)];
            }
        }

        return new DavBody($root, $properties, $namesOnly, $hrefs, $filter);
    }

    /**
     * The elements in the value sabre/xml read, with their attributes and
     * the elements in them.
     *
     * @return list<DavElement>
     */
    private static function elements(mixed $value): array
    {
        $elements = [];
        foreach (is_array($value) ? $value : [] as $child) {
            if (!is_array($child) || !is_string($child['name'] ?? null)) {
                continue;
            }
            $attributes = [];
            foreach (is_array($child['attributes'] ?? null) ? $child['attributes'] : [] as $name => $attribute) {
                if (is_string($attribute)) {
                    $attributes[(string) $name] = $attribute;
                }
            }
            $elements[] = new DavElement($child['name'], $attributes, self::elements($child['value'] ?? null));
        }

        return $elements;
    }

    /**
     * The elements in the value sabre/xml read, each with its name and
     * its own value.
     *
     * @return list<array{string, mixed}>
     */
    private static function children(mixed $value): array
    {
        $children = [];
        foreach (is_array($value) ? $value : [] as $child) {
            if (is_array($child) && is_string($child['name'] ?? null)) {
                $children[] = [$child['name'], $child['value'] ?? null];
            }
        }

        return $children;
    }
}

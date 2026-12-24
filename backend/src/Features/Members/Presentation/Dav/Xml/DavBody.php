<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Dav\Xml;

/**
 * What the XML body of a PROPFIND or REPORT asks for. Element names are
 * in Clark notation, such as "{DAV:}prop".
 */
final readonly class DavBody
{
    /**
     * @param string            $root       the outermost element
     * @param null|list<string> $properties the requested properties, null for all (allprop)
     * @param bool              $namesOnly  whether only the names of the properties are wanted (propname)
     * @param list<string>      $hrefs      the addresses of an addressbook-multiget, as sent
     * @param bool              $hasFilter  whether an addressbook-query has a filter with conditions
     */
    public function __construct(
        public string $root,
        public ?array $properties = null,
        public bool $namesOnly = false,
        public array $hrefs = [],
        public bool $hasFilter = false,
    ) {}
}

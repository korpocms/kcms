<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\Internal;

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
     * @param list<string>      $hrefs      the addresses of a multiget, as sent
     * @param list<DavElement>  $filter     the conditions in the filter of a query
     */
    public function __construct(
        public string $root,
        public ?array $properties = null,
        public bool $namesOnly = false,
        public array $hrefs = [],
        public array $filter = [],
    ) {}
}

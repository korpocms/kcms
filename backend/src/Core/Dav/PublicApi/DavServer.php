<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\PublicApi;

use Kcms\Core\Dav\Internal\CollectionType;
use Kcms\Core\Dav\Internal\DavBody;
use Kcms\Core\Dav\Internal\DavPath;
use Kcms\Core\Dav\Internal\DavProperties;
use Kcms\Core\Dav\Internal\DavQuery;
use Kcms\Core\Dav\Internal\DavXml;
use Kcms\Core\Dav\Internal\ParseFailure;
use Kcms\Core\Dav\Internal\ParseQueryFailure;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;

/**
 * Answers the apps that sync read-only collections below /dav/ (WebDAV,
 * RFC 4918, ADR 046). The principal of the device is already
 * authenticated; the collections answer for it.
 *
 * Apps delete their copies when a collection is empty. So a collection
 * that cannot be read answers 500, never an empty or partial one.
 */
final readonly class DavServer
{
    private const array METHODS = ['OPTIONS', 'GET', 'HEAD', 'PROPFIND', 'REPORT'];

    /**
     * @param ?string             $accountName the name apps show for the account, null while none is set
     * @param list<DavCollection> $collections
     */
    public function __construct(private ?string $accountName, private array $collections) {}

    /**
     * What the server offers. It needs neither a login nor a collection.
     */
    public static function options(): Response
    {
        return new Response(200, [['DAV', self::compliance()], ['Allow', implode(', ', self::METHODS)]]);
    }

    public function respond(Request $request): Response
    {
        $path = DavPath::normalized($request->path, $this->collectionPaths());

        $response = match ($request->method) {
            'OPTIONS' => self::options(),
            'GET', 'HEAD' => $this->item($path, $request),
            'PROPFIND' => $this->listing($path, $request),
            'REPORT' => $this->report($path, $request),
            default => self::readOnly($request),
        };

        return $response->withHeader('DAV', self::compliance())->withHeader('Cache-Control', 'private, no-store');
    }

    /**
     * A single item. Collections have no content to download.
     */
    private function item(string $path, Request $request): Response
    {
        if ($this->isCollection($path)) {
            return Problem::methodNotAllowed(['OPTIONS', 'PROPFIND', 'REPORT'])->toResponse();
        }
        $collection = $this->collectionWithItem($path);
        if (null === $collection) {
            return self::notFound();
        }
        $items = self::itemsOf($collection);
        if ($items instanceof Response) {
            return $items;
        }
        $item = self::itemAt($path, $collection, $items);
        if (null === $item) {
            return self::notFound();
        }
        if ($request->matchesEntityTag($item->etag)) {
            return new Response(304, [['ETag', $item->etag]]);
        }

        return new Response(200, [['Content-Type', $collection->kind()->type()->contentType], ['ETag', $item->etag], ['X-Content-Type-Options', 'nosniff']], $item->data);
    }

    /**
     * PROPFIND: the properties of a resource and, with "Depth: 1", of
     * those directly in it.
     */
    private function listing(string $path, Request $request): Response
    {
        $holder = $this->collectionWithItem($path);
        if (null === $holder && !$this->isCollection($path)) {
            return self::notFound();
        }
        $depth = trim($request->header('depth') ?? '');
        if (!in_array($depth, ['0', '1'], true)) {
            return self::forbidden(DavXml::DAV.'propfind-finite-depth');
        }
        // An empty body asks for all properties (RFC 4918, section 9.1).
        $body = '' === $request->body && !$request->bodyTooLarge ? new DavBody(DavXml::DAV.'propfind') : self::body($request);
        if ($body instanceof Response) {
            return $body;
        }
        if (DavXml::DAV.'propfind' !== $body->root) {
            return Problem::badRequest('The body of a PROPFIND is a propfind element.')->toResponse();
        }

        $resources = null === $holder ? $this->resourcesAt($path, '1' === $depth) : self::itemResource($path, $holder);

        return $resources instanceof Response ? $resources : self::multistatus($body, $resources);
    }

    /**
     * The properties of the collection at the path and, if wanted, of its
     * children, by path. The root and the principal read no items.
     *
     * @return array<string, array<string, null|array<int|string, mixed>|string>>|Response
     */
    private function resourcesAt(string $path, bool $withChildren): array|Response
    {
        $types = self::types();
        if (DavPath::ROOT === $path) {
            $resources = [$path => DavProperties::ofRoot($this->accountName)];
            if ($withChildren) {
                $resources[DavPath::PRINCIPAL] = DavProperties::ofPrincipal($this->accountName, $types);
                foreach ($types as $type) {
                    $resources[$type->home] = DavProperties::ofHome($type);
                }
            }

            return $resources;
        }
        if (DavPath::PRINCIPAL === $path) {
            return [$path => DavProperties::ofPrincipal($this->accountName, $types)];
        }

        $home = array_find($types, static fn (CollectionType $type): bool => $type->home === $path);
        if (null !== $home) {
            return $this->homeResources($home, $withChildren);
        }
        $collection = $this->collectionAt($path);
        if (null === $collection) {
            return self::notFound();
        }
        $items = self::itemsOf($collection);
        if ($items instanceof Response) {
            return $items;
        }

        $type = $collection->kind()->type();
        $resources = [$path => DavProperties::ofCollection($type, $collection->displayName(), self::version($items))];
        foreach ($withChildren ? $items : [] as $item) {
            $resources[DavPath::ofItem($type, $path, $item->id)] = DavProperties::ofItem($type, $item->etag, $item->data);
        }

        return $resources;
    }

    /**
     * The properties of a home and, if wanted, of its collections, by
     * path. The collections are read for their versions, and without the
     * children too: a failure answers 500 for the home as well.
     *
     * @return array<string, array<string, null|array<int|string, mixed>|string>>|Response
     */
    private function homeResources(CollectionType $home, bool $withChildren): array|Response
    {
        $resources = [$home->home => DavProperties::ofHome($home)];
        foreach ($this->collections as $collection) {
            $type = $collection->kind()->type();
            if ($type->home !== $home->home) {
                continue;
            }
            $items = self::itemsOf($collection);
            if ($items instanceof Response) {
                return $items;
            }
            if ($withChildren) {
                $resources[self::pathOf($collection)] = DavProperties::ofCollection($type, $collection->displayName(), self::version($items));
            }
        }

        return $resources;
    }

    /**
     * The properties of the item at the path, by its path.
     *
     * @return array<string, array<string, null|array<int|string, mixed>|string>>|Response
     */
    private static function itemResource(string $path, DavCollection $collection): array|Response
    {
        $items = self::itemsOf($collection);
        if ($items instanceof Response) {
            return $items;
        }
        $item = self::itemAt($path, $collection, $items);
        if (null === $item) {
            return self::notFound();
        }
        $type = $collection->kind()->type();

        return [DavPath::ofItem($type, self::pathOf($collection), $item->id) => DavProperties::ofItem($type, $item->etag, $item->data)];
    }

    /**
     * REPORT: the items an app names, or those that match its query. A
     * filter that is not supported is refused rather than ignored, so an
     * app never takes all items for the matching ones.
     */
    private function report(string $path, Request $request): Response
    {
        if (null === $this->collectionWithItem($path) && !$this->isCollection($path)) {
            return self::notFound();
        }
        $body = self::body($request);
        if ($body instanceof Response) {
            return $body;
        }
        $collection = $this->collectionAt($path);
        $type = $collection?->kind()->type();
        if (null === $collection || null === $type || !in_array($body->root, [$type->multiget, $type->query], true)) {
            return self::forbidden(DavXml::DAV.'supported-report');
        }
        $isMultiget = $type->multiget === $body->root;
        $query = DavQuery::parse($type, $isMultiget ? [] : $body->filter);
        if ($query instanceof ParseQueryFailure) {
            return self::forbidden(match ($query) {
                ParseQueryFailure::Unsupported => $type->supportedFilter,
                ParseQueryFailure::Malformed => $type->validFilter,
            });
        }
        $items = self::itemsOf($collection);
        if ($items instanceof Response) {
            return $items;
        }

        $found = $isMultiget ? [] : array_filter($items, static fn (DavItem $item): bool => $query->matches($item->span?->start, $item->span?->end));
        $missing = [];
        foreach ($isMultiget ? $body->hrefs : [] as $href) {
            $item = self::itemAt(DavPath::ofHref($href, $request->header('host')) ?? '', $collection, $items);
            if (null === $item) {
                $missing[$href] = DavXml::missing($href);
            } else {
                // By ID, so an item named twice is sent once.
                $found[$item->id] = $item;
            }
        }
        // Every item is sent whole: parts of it, an expansion, or a limit
        // that the app asks for with the data are ignored. No event
        // repeats, so there is nothing to expand (ADR 046).
        $withData = in_array($type->data, $body->properties ?? [], true);
        $responses = array_map(
            static fn (DavItem $item): array => DavProperties::response(
                DavPath::ofItem($type, $path, $item->id),
                [...DavProperties::ofItem($type, $item->etag, $item->data), ...($withData ? [$type->data => $item->data] : [])],
                $body,
            ),
            array_values($found),
        );

        return self::xml(207, DavXml::multistatus([...$responses, ...array_values($missing)]));
    }

    /**
     * The items of the collection by ID. A failure is a 500 response
     * instead, never an empty collection.
     *
     * @return array<string, DavItem>|Response
     */
    private static function itemsOf(DavCollection $collection): array|Response
    {
        $items = $collection->items();

        return $items instanceof DavCollectionUnavailable
            ? Problem::internalError()->toResponse()
            : array_column($items, null, 'id');
    }

    /**
     * The version of a collection, which changes when an item is added,
     * changed, or removed. Nothing about earlier versions is stored
     * (ADR 046).
     *
     * @param array<string, DavItem> $items
     */
    private static function version(array $items): string
    {
        $etags = array_map(static fn (DavItem $item): string => $item->id.' '.$item->etag, array_values($items));
        // The order of the items says nothing about the content.
        sort($etags, SORT_STRING);

        return hash('sha256', implode("\n", $etags));
    }

    /**
     * @param array<string, DavItem> $items of the collection, by ID
     */
    private static function itemAt(string $path, DavCollection $collection, array $items): ?DavItem
    {
        return $items[DavPath::itemId($collection->kind()->type(), self::pathOf($collection), $path) ?? ''] ?? null;
    }

    private function collectionAt(string $path): ?DavCollection
    {
        return array_find($this->collections, static fn (DavCollection $collection): bool => self::pathOf($collection) === $path);
    }

    /**
     * The collection whose items have paths like this one, whether or not
     * the item exists.
     */
    private function collectionWithItem(string $path): ?DavCollection
    {
        return array_find($this->collections, static fn (DavCollection $collection): bool => null !== DavPath::itemId($collection->kind()->type(), self::pathOf($collection), $path));
    }

    private function isCollection(string $path): bool
    {
        return in_array($path, $this->collectionPaths(), true);
    }

    /**
     * @return list<string>
     */
    private function collectionPaths(): array
    {
        return [
            DavPath::ROOT,
            DavPath::PRINCIPAL,
            ...array_map(static fn (CollectionType $type): string => $type->home, self::types()),
            ...array_map(self::pathOf(...), $this->collections),
        ];
    }

    private static function pathOf(DavCollection $collection): string
    {
        return DavPath::ofCollection($collection->kind()->type(), $collection->name());
    }

    /**
     * @return list<CollectionType>
     */
    private static function types(): array
    {
        return array_map(static fn (DavCollectionKind $kind): CollectionType => $kind->type(), DavCollectionKind::cases());
    }

    /**
     * The value of the DAV header.
     */
    private static function compliance(): string
    {
        return implode(', ', ['1', '3', ...array_map(static fn (CollectionType $type): string => $type->compliance, self::types())]);
    }

    private static function body(Request $request): DavBody|Response
    {
        if ($request->bodyTooLarge) {
            return Problem::payloadTooLarge()->toResponse();
        }
        $body = DavXml::parse($request->body);

        return $body instanceof ParseFailure ? Problem::badRequest(match ($body) {
            ParseFailure::Malformed => 'The request body is not valid XML.',
            ParseFailure::DocumentType => 'The request body must not have a document type.',
        })->toResponse() : $body;
    }

    /**
     * @param array<string, array<string, null|array<int|string, mixed>|string>> $resources properties by path
     */
    private static function multistatus(DavBody $body, array $resources): Response
    {
        $responses = [];
        foreach ($resources as $href => $properties) {
            $responses[] = DavProperties::response($href, $properties, $body);
        }

        return self::xml(207, DavXml::multistatus($responses));
    }

    /**
     * Every other method would write or lock, for which nobody has the
     * privilege.
     */
    private static function readOnly(Request $request): Response
    {
        $href = preg_replace_callback('/[^\x21-\x7E]/', static fn (array $byte): string => rawurlencode($byte[0]), $request->path) ?? '';

        return self::forbidden(DavXml::DAV.'need-privileges', [
            DavXml::DAV.'resource' => [
                DavXml::DAV.'href' => $href,
                DavXml::DAV.'privilege' => [DavXml::DAV.'write' => null],
            ],
        ]);
    }

    /**
     * @param null|array<string, mixed> $detail
     */
    private static function forbidden(string $condition, ?array $detail = null): Response
    {
        return self::xml(403, DavXml::error($condition, $detail));
    }

    private static function notFound(): Response
    {
        return Problem::notFound('Nothing exists at this address.')->toResponse();
    }

    private static function xml(int $status, string $xml): Response
    {
        return new Response($status, [['Content-Type', DavXml::CONTENT_TYPE]], $xml);
    }
}

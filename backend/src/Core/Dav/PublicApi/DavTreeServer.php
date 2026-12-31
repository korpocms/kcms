<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\PublicApi;

use Kcms\Core\Dav\Internal\DavPath;
use Kcms\Core\Dav\Internal\DavProperties;
use Kcms\Core\Dav\Internal\DavResponses;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;

/**
 * Answers the file managers and apps that open a read-only tree of
 * directories and files over WebDAV (RFC 4918, ADR 052). The principal of
 * the device is already authenticated; the tree answers for it.
 */
final readonly class DavTreeServer
{
    private const array METHODS = ['OPTIONS', 'GET', 'HEAD', 'PROPFIND'];

    /** Without class 2, locking, the Finder mounts the tree read-only. */
    private const string COMPLIANCE = '1, 3';

    /**
     * @param string $root the path of the tree with a slash at its end, such as "/dav/files/"
     */
    public function __construct(private string $root, private DavTree $tree) {}

    /**
     * What the server offers. It needs neither a login nor a tree.
     */
    public static function options(): Response
    {
        return new Response(200, [['DAV', self::COMPLIANCE], ['Allow', implode(', ', self::METHODS)], ['Cache-Control', 'private, no-store']]);
    }

    public function respond(Request $request): Response
    {
        $response = match ($request->method) {
            'OPTIONS' => self::options(),
            'GET', 'HEAD' => $this->content($request),
            'PROPFIND' => $this->listing($request),
            default => DavResponses::readOnly($request),
        };
        // A file says itself how long it may be kept.
        if (null === $response->header('Cache-Control')) {
            $response = $response->withHeader('Cache-Control', 'private, no-store');
        }

        return $response->withHeader('DAV', self::COMPLIANCE);
    }

    /**
     * A single file. Directories have no content to download.
     */
    private function content(Request $request): Response
    {
        $names = DavPath::names($this->root, $request->path);
        $node = null === $names ? FindNodeFailure::NotFound : $this->nodeAt($names, $request);
        if ($node instanceof FindNodeFailure) {
            return self::failed($node);
        }

        return $node->isDirectory
            ? Problem::methodNotAllowed(['OPTIONS', 'PROPFIND'])->toResponse()
            : $this->tree->content($node, $request);
    }

    /**
     * PROPFIND: the properties of a node and, with "Depth: 1", of those
     * directly in it.
     */
    private function listing(Request $request): Response
    {
        $names = DavPath::names($this->root, $request->path);
        if (null === $names) {
            return DavResponses::notFound();
        }
        $node = $this->nodeAt($names, $request);
        if ($node instanceof FindNodeFailure) {
            return self::failed($node);
        }
        $withChildren = DavResponses::withChildren($request);
        if ($withChildren instanceof Response) {
            return $withChildren;
        }
        $body = DavResponses::propfindBody($request);
        if ($body instanceof Response) {
            return $body;
        }
        $children = $withChildren && $node->isDirectory ? $this->tree->children($node) : [];
        if ($children instanceof ChildrenFailure) {
            return self::failed($children);
        }

        // The names as the app sent them, so it recognizes its own path.
        $path = DavPath::ofNames($this->root, $names, $node->isDirectory);
        $resources = [$path => self::properties($node, [] === $names ? $this->tree->displayName() : $node->name)];
        foreach ($children as $child) {
            $resources[DavPath::ofNames($path, [$child->name], $child->isDirectory)] = self::properties($child, $child->name);
        }

        return DavResponses::multistatus($body, $resources);
    }

    /**
     * The node at the path of the request. A directory is found without
     * the slash at its end too, but a file is not found with one.
     *
     * @param list<string> $names in the path
     */
    #[\NoDiscard]
    private function nodeAt(array $names, Request $request): DavNode|FindNodeFailure
    {
        $node = $this->tree->find($names);

        return $node instanceof DavNode && !$node->isDirectory && str_ends_with($request->path, '/') ? FindNodeFailure::NotFound : $node;
    }

    /**
     * @return array<string, null|array<int|string, mixed>|string>
     */
    private static function properties(DavNode $node, string $name): array
    {
        return $node->isDirectory
            ? DavProperties::ofDirectory($name, $node->changedAt)
            : DavProperties::ofFile($name, $node->changedAt, $node->size, $node->mediaType, $node->etag);
    }

    private static function failed(ChildrenFailure|FindNodeFailure $failure): Response
    {
        return match ($failure) {
            FindNodeFailure::NotFound, ChildrenFailure::NotFound => DavResponses::notFound(),
            FindNodeFailure::NotPermitted => Problem::forbidden()->toResponse(),
            FindNodeFailure::ReadFailed, ChildrenFailure::ReadFailed => Problem::internalError()->toResponse(),
        };
    }
}

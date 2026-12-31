<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Core\Dav;

use Kcms\Core\Dav\PublicApi\ChildrenFailure;
use Kcms\Core\Dav\PublicApi\DavNode;
use Kcms\Core\Dav\PublicApi\DavTree;
use Kcms\Core\Dav\PublicApi\FindNodeFailure;
use Kcms\Core\Http\PublicApi\FileDisposition;
use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;

/**
 * A tree with fixed nodes by their path of names, such as "Kasse/Belege".
 * A failure answers instead of the nodes or the children.
 */
final class FakeTree implements DavTree
{
    /** @var list<list<string>> the names the server asked for */
    public array $asked = [];

    /**
     * @param array<string, DavNode> $nodes   by path
     * @param string                 $content the file on disk that every file has as its content
     */
    public function __construct(
        private readonly array $nodes,
        private readonly string $content = '',
        private readonly ?FindNodeFailure $findFailure = null,
        private readonly ?ChildrenFailure $childrenFailure = null,
    ) {}

    public function displayName(): string
    {
        return 'Ablage';
    }

    public function find(array $names): DavNode|FindNodeFailure
    {
        $this->asked[] = $names;
        if (null !== $this->findFailure) {
            return $this->findFailure;
        }

        return [] === $names ? new DavNode(null, 'root', true) : $this->nodes[implode('/', $names)] ?? FindNodeFailure::NotFound;
    }

    public function children(DavNode $directory): array|ChildrenFailure
    {
        if (null !== $this->childrenFailure) {
            return $this->childrenFailure;
        }
        $parent = null === $directory->id ? '.' : (string) array_search($directory, $this->nodes, true);

        return array_values(array_filter($this->nodes, static fn (string $path): bool => dirname($path) === $parent, ARRAY_FILTER_USE_KEY));
    }

    public function content(DavNode $file, Request $request): Response
    {
        return Response::file($this->content, $file->mediaType ?? '', $file->name, FileDisposition::Attachment, $file->etag ?? '', $request);
    }
}

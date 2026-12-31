<?php

declare(strict_types=1);

namespace Kcms\Core\Dav\PublicApi;

use Kcms\Core\Http\PublicApi\Request;
use Kcms\Core\Http\PublicApi\Response;

/**
 * Read-only directories and files that a device opens like a drive. A
 * feature implements it for the principal of the device.
 */
interface DavTree
{
    /**
     * The name apps show for the root.
     */
    public function displayName(): string;

    /**
     * The node with these names from the root down, or the root without
     * names. The server asks for it first in every request that reads, so
     * it also checks whether the principal may use the tree.
     *
     * @param list<string> $names decoded, but otherwise as the app sent them
     */
    #[\NoDiscard]
    public function find(array $names): DavNode|FindNodeFailure;

    /**
     * What the principal may see directly in the directory.
     *
     * @return ChildrenFailure|list<DavNode>
     */
    #[\NoDiscard]
    public function children(DavNode $directory): array|ChildrenFailure;

    /**
     * The answer to a GET or HEAD of the file, with its ranges and
     * conditions.
     */
    public function content(DavNode $file, Request $request): Response;
}

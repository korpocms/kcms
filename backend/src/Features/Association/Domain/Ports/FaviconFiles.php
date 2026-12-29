<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Ports;

use Kcms\Features\Association\Domain\Model\Favicon;

/**
 * The favicon in persistent storage (ADR 019). Whether one is set is
 * whether its file exists.
 */
interface FaviconFiles
{
    #[\NoDiscard]
    public function find(): Favicon|FindFaviconFailure;

    /**
     * Replaces the favicon with the PNG at the path, which is moved away.
     * Only a square PNG of a favicon's size is taken, judged by its
     * content; anything else leaves the stored favicon as it is.
     */
    #[\NoDiscard]
    public function write(string $sourcePath): Favicon|WriteFaviconFailure;

    /**
     * Deletes the favicon; without one, there is nothing to do.
     */
    #[\NoDiscard]
    public function delete(): ?DeleteFaviconFailure;
}

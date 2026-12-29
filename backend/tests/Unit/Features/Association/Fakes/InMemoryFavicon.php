<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Association\Fakes;

use Kcms\Features\Association\Domain\Model\Favicon;
use Kcms\Features\Association\Domain\Ports\DeleteFaviconFailure;
use Kcms\Features\Association\Domain\Ports\FaviconFiles;
use Kcms\Features\Association\Domain\Ports\FindFaviconFailure;
use Kcms\Features\Association\Domain\Ports\WriteFaviconFailure;

/**
 * Keeps the favicon in memory; its version is the path it was written
 * from.
 */
final class InMemoryFavicon implements FaviconFiles
{
    public ?WriteFaviconFailure $writeFails = null;

    public ?DeleteFaviconFailure $deleteFails = null;

    public bool $storageFails = false;

    public function __construct(public ?string $stored = null) {}

    #[\NoDiscard]
    public function find(): Favicon|FindFaviconFailure
    {
        if ($this->storageFails) {
            return FindFaviconFailure::StorageFailed;
        }

        return null === $this->stored ? FindFaviconFailure::NotSet : new Favicon('/favicon.png', $this->stored);
    }

    #[\NoDiscard]
    public function write(string $sourcePath): Favicon|WriteFaviconFailure
    {
        if (null !== $this->writeFails) {
            return $this->writeFails;
        }
        $this->stored = $sourcePath;

        return new Favicon('/favicon.png', $sourcePath);
    }

    #[\NoDiscard]
    public function delete(): ?DeleteFaviconFailure
    {
        if (null !== $this->deleteFails) {
            return $this->deleteFails;
        }
        $this->stored = null;

        return null;
    }
}

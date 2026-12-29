<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Internal;

use Kcms\Features\Association\Domain\Model\Favicon;
use Kcms\Features\Association\Domain\Ports\FaviconFiles;
use Kcms\Features\Association\Domain\Ports\FindFaviconFailure;

/**
 * The favicon that browsers show for the app and the public pages.
 */
final readonly class Favicons
{
    public function __construct(private FaviconFiles $files) {}

    #[\NoDiscard]
    public function favicon(): Favicon|ReadFaviconFailure
    {
        $favicon = $this->files->find();
        if ($favicon instanceof FindFaviconFailure) {
            return match ($favicon) {
                FindFaviconFailure::NotSet => ReadFaviconFailure::NotSet,
                FindFaviconFailure::StorageFailed => ReadFaviconFailure::StorageFailed,
            };
        }

        return $favicon;
    }
}

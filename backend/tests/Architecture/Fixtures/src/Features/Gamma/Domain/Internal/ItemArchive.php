<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

final readonly class ItemArchive
{
    // Forbidden: ItemMissing is a variant of the failure of ItemSource::find().
    #[\NoDiscard]
    public function status(int $id): ?ItemMissing
    {
        return 0 === $id ? ItemMissing::Archived : null;
    }
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

interface ItemSource
{
    // Allowed: ItemStore::find() implements this method, so both are one function.
    #[\NoDiscard]
    public function find(int $id): FindItemFailure|Item;
}

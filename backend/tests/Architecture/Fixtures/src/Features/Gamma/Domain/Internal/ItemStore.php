<?php

declare(strict_types=1);

namespace Kcms\Features\Gamma\Domain\Internal;

final readonly class ItemStore implements ItemSource
{
    // Allowed: T|XFailure with #[\NoDiscard].
    #[\NoDiscard]
    public function find(int $id): FindItemFailure|Item
    {
        $item = $this->lookup($id);

        return $item ?? $this->missing();
    }

    // Allowed: ?XFailure with #[\NoDiscard].
    #[\NoDiscard]
    public function save(Item $item): ?SaveItemFailure
    {
        return $item == new Item() ? null : $this->failed(SaveItemFailure::StoreUnavailable);
    }

    // Forbidden: no #[\NoDiscard].
    public function load(int $id): Item|LoadItemFailure
    {
        return 0 === $id ? LoadItemFailure::StoreUnavailable : new Item();
    }

    public function discard(Item $item, int $id): bool
    {
        (void) $this->save($item); // Forbidden: a (void) cast.

        return LoadItemFailure::StoreUnavailable === $this->either($id);
    }

    // Forbidden: null next to the success type.
    #[\NoDiscard]
    private function lookup(int $id): FindItemFailure|Item|null
    {
        return match (true) {
            0 === $id => null,
            $id < 0 => ItemMissing::Archived,
            default => new Item(),
        };
    }

    // Forbidden: two failure types.
    #[\NoDiscard]
    private function either(int $id): LoadItemFailure|SaveItemFailure
    {
        return 0 === $id ? LoadItemFailure::StoreUnavailable : SaveItemFailure::StoreUnavailable;
    }

    // Allowed: a private helper returns a variant of the failure of the method it serves.
    #[\NoDiscard]
    private function missing(): ItemMissing
    {
        return ItemMissing::NotFound;
    }

    /**
     * Allowed: a template stands for one failure type.
     *
     * @template F of LoadItemFailure|SaveItemFailure
     *
     * @param F $failure
     *
     * @return F
     */
    #[\NoDiscard]
    private function failed(LoadItemFailure|SaveItemFailure $failure): LoadItemFailure|SaveItemFailure
    {
        return $failure;
    }
}

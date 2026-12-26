<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Dav\Cards;

use Kcms\Features\Members\Domain\PublicApi\ContactView;

/**
 * The cards of the address book, a group card per status among them, and
 * its version, which changes when a card is added, changed, or removed.
 * Nothing about earlier versions is stored (ADR 046).
 */
final readonly class AddressBook
{
    public string $version;

    /**
     * @param array<string, ContactCard> $cards by UID
     */
    private function __construct(private array $cards)
    {
        $etags = array_map(static fn (ContactCard $card): string => $card->memberId.' '.$card->etag, array_values($cards));
        // The order of the names says nothing about the content.
        sort($etags, SORT_STRING);
        $this->version = hash('sha256', implode("\n", $etags));
    }

    /**
     * @param list<ContactView> $contacts
     */
    public static function of(array $contacts): self
    {
        $cards = [];
        $groups = [];
        foreach ($contacts as $contact) {
            $cards[$contact->id] = ContactCard::of($contact);
            if (null !== $contact->statusId && null !== $contact->statusName) {
                $groups[$contact->statusId] ??= [$contact->statusName, []];
                $groups[$contact->statusId][1][] = $contact->id;
            }
        }
        // Status and member IDs are both UUIDs, so they share the paths.
        foreach ($groups as $statusId => [$statusName, $memberIds]) {
            $cards[$statusId] = ContactCard::group($statusId, $statusName, $memberIds);
        }

        return new self($cards);
    }

    /**
     * @return list<ContactCard>
     */
    public function cards(): array
    {
        return array_values($this->cards);
    }

    public function card(string $memberId): ?ContactCard
    {
        return $this->cards[$memberId] ?? null;
    }
}

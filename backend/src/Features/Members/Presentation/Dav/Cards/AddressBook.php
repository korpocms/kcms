<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Dav\Cards;

use Kcms\Features\Members\Domain\PublicApi\ContactView;

/**
 * The cards of the address book and its version, which changes when a
 * card is added, changed, or removed. Nothing about earlier versions is
 * stored (ADR 046).
 */
final readonly class AddressBook
{
    public string $version;

    /**
     * @param array<string, ContactCard> $cards by member ID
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
     * @param ?string           $organization   the company of every card, see ContactCard
     * @param ?string           $profileBaseUrl the link to each profile, see ContactCard
     */
    public static function of(array $contacts, ?string $organization = null, ?string $profileBaseUrl = null): self
    {
        $cards = [];
        foreach ($contacts as $contact) {
            $cards[$contact->id] = ContactCard::of($contact, $organization, $profileBaseUrl);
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

<?php

declare(strict_types=1);

namespace Kcms\Features\Members\Presentation\Dav;

use Kcms\Core\Dav\PublicApi\DavCollection;
use Kcms\Core\Dav\PublicApi\DavCollectionKind;
use Kcms\Core\Dav\PublicApi\DavCollectionUnavailable;
use Kcms\Core\Dav\PublicApi\DavItem;
use Kcms\Features\Members\Domain\PublicApi\ContactsDenied;
use Kcms\Features\Members\Domain\PublicApi\ContactsFailure;
use Kcms\Features\Members\Domain\PublicApi\ContactsUnavailable;
use Kcms\Features\Members\Domain\PublicApi\ContactView;
use Kcms\Features\Members\Domain\PublicApi\MembersFacade;
use Kcms\Features\Members\Presentation\Dav\Cards\ContactCard;

/**
 * The address book of the current members for contacts apps (ADR 046).
 */
final readonly class ContactsCollection implements DavCollection
{
    /**
     * @param ?string $associationName the name contacts apps show for the address book and as the
     *                                 company of every contact, null while none is set
     * @param ?string $profileBaseUrl  the absolute URL of a profile without the member ID, null for no links
     */
    public function __construct(private MembersFacade $members, private ?string $associationName, private ?string $profileBaseUrl = null) {}

    public function kind(): DavCollectionKind
    {
        return DavCollectionKind::AddressBook;
    }

    public function name(): string
    {
        return 'members';
    }

    public function displayName(): string
    {
        // Apps show this name in their list of address books, where a
        // plain "Mitglieder" says nothing about whose members.
        return $this->associationName ?? 'Mitglieder';
    }

    /**
     * Without the permission the address book is empty, so apps delete
     * their contacts.
     */
    #[\NoDiscard]
    public function items(): array|DavCollectionUnavailable
    {
        $contacts = $this->members->contacts();
        if ($contacts instanceof ContactsFailure) {
            return match (true) {
                $contacts instanceof ContactsDenied => [],
                $contacts instanceof ContactsUnavailable => match ($contacts) {
                    ContactsUnavailable::DatabaseFailed, ContactsUnavailable::RelationsUnavailable => DavCollectionUnavailable::ReadFailed,
                },
            };
        }

        return array_map(function (ContactView $contact): DavItem {
            $card = ContactCard::of($contact, $this->associationName, $this->profileBaseUrl);

            return new DavItem($card->memberId, $card->vcard);
        }, $contacts);
    }
}

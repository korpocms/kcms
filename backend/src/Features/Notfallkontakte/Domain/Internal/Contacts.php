<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\Internal;

use Kcms\Features\Notfallkontakte\Domain\Model\Contact;
use Kcms\Features\Notfallkontakte\Domain\Model\ContactDraft;
use Kcms\Features\Notfallkontakte\Domain\Ports\ContactsOfMemberFailure;
use Kcms\Features\Notfallkontakte\Domain\Ports\ContactStore;
use Kcms\Features\Notfallkontakte\Domain\Ports\ReplaceContactsFailure;

/**
 * The emergency contacts of members, at most MAX_CONTACTS each. A contact
 * has a name of at most 200 characters, and optionally a phone number of
 * at most 50, an e-mail address of at most 254, and a comment of at most
 * 500. Values are trimmed; an empty optional value is none.
 */
final readonly class Contacts
{
    public const int MAX_CONTACTS = 20;

    private const int MAX_NAME = 200;

    private const int MAX_PHONE = 50;

    private const int MAX_EMAIL = 254;

    private const int MAX_COMMENT = 500;

    public function __construct(private ContactStore $store) {}

    /**
     * @return ContactsOfFailure|list<Contact>
     */
    #[\NoDiscard]
    public function ofMember(string $memberRef): array|ContactsOfFailure
    {
        $contacts = $this->store->ofMember($memberRef);

        return $contacts instanceof ContactsOfMemberFailure ? ContactsOfFailure::DatabaseFailed : $contacts;
    }

    /**
     * Replaces the member's contacts with the drafts, in their order. A
     * draft with an ID keeps that contact's ID, one without gets a new ID.
     *
     * @param list<ContactDraft> $drafts
     */
    #[\NoDiscard]
    public function replace(string $memberRef, array $drafts): ?ReplaceFailure
    {
        if (count($drafts) > self::MAX_CONTACTS) {
            return ReplaceFailure::TooManyContacts;
        }
        $current = $this->store->ofMember($memberRef);
        if ($current instanceof ContactsOfMemberFailure) {
            return ReplaceFailure::DatabaseFailed;
        }
        $unused = array_fill_keys(array_map(static fn (Contact $contact): string => $contact->id, $current), true);
        $contacts = [];
        foreach ($drafts as $draft) {
            $contact = self::contactOf($draft, $unused);
            if ($contact instanceof ReplaceFailure) {
                return $contact;
            }
            $contacts[] = $contact;
        }

        return $this->store->replace($memberRef, $contacts) instanceof ReplaceContactsFailure ? ReplaceFailure::DatabaseFailed : null;
    }

    /**
     * Removes all of the member's contacts.
     */
    #[\NoDiscard]
    public function forget(string $memberRef): ?ForgetFailure
    {
        return $this->store->replace($memberRef, []) instanceof ReplaceContactsFailure ? ForgetFailure::DatabaseFailed : null;
    }

    /**
     * @param array<string, true> $unused the IDs of the member's contacts no earlier draft took
     */
    #[\NoDiscard]
    private static function contactOf(ContactDraft $draft, array &$unused): Contact|ReplaceFailure
    {
        $name = trim($draft->name);
        $phone = self::optional($draft->phone);
        $email = self::optional($draft->email);
        $comment = self::optional($draft->comment);
        if ('' === $name) {
            return ReplaceFailure::NameMissing;
        }
        if (self::isLonger($name, self::MAX_NAME) || self::isLonger($phone, self::MAX_PHONE) || self::isLonger($email, self::MAX_EMAIL) || self::isLonger($comment, self::MAX_COMMENT)) {
            return ReplaceFailure::TooLong;
        }
        if (null !== $email && false === filter_var($email, FILTER_VALIDATE_EMAIL, FILTER_FLAG_EMAIL_UNICODE)) {
            return ReplaceFailure::EmailMalformed;
        }
        $id = $draft->id;
        if (null === $id) {
            $id = Uuid::generate();
            if ($id instanceof GenerateUuidFailure) {
                return ReplaceFailure::RandomnessFailed;
            }
        } elseif (isset($unused[$id])) {
            unset($unused[$id]);
        } else {
            return ReplaceFailure::UnknownContact;
        }

        return new Contact($id, $name, $phone, $email, $comment);
    }

    private static function optional(?string $value): ?string
    {
        $value = trim($value ?? '');

        return '' === $value ? null : $value;
    }

    private static function isLonger(?string $value, int $max): bool
    {
        return null !== $value && mb_strlen($value, 'UTF-8') > $max;
    }
}

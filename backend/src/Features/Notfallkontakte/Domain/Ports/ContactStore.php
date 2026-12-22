<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\Ports;

use Kcms\Features\Notfallkontakte\Domain\Model\Contact;

interface ContactStore
{
    /**
     * @return ContactsOfMemberFailure|list<Contact> in their order
     */
    #[\NoDiscard]
    public function ofMember(string $memberRef): array|ContactsOfMemberFailure;

    /**
     * Replaces all of the member's contacts with these, in this order, at
     * once: on a failure, the old ones stay.
     *
     * @param list<Contact> $contacts
     */
    #[\NoDiscard]
    public function replace(string $memberRef, array $contacts): ?ReplaceContactsFailure;
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\PublicApi;

/**
 * The emergency contacts section of a member's profile: the contacts in
 * their order, and whether the caller may change them.
 */
final readonly class ContactsProfileView
{
    /**
     * @param list<ContactView> $contacts
     */
    public function __construct(
        public array $contacts,
        public bool $canEdit,
    ) {}
}

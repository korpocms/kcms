<?php

declare(strict_types=1);

namespace Kcms\Features\Notfallkontakte\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Principal;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Notfallkontakte\Domain\Extensions\IsVisibleFailure;
use Kcms\Features\Notfallkontakte\Domain\Extensions\MemberDirectory;
use Kcms\Features\Notfallkontakte\Domain\Internal\Assembly\NotfallkontakteAssembly;
use Kcms\Features\Notfallkontakte\Domain\Internal\ContactsOfFailure;
use Kcms\Features\Notfallkontakte\Domain\Internal\ForgetFailure;
use Kcms\Features\Notfallkontakte\Domain\Internal\OwnMember;
use Kcms\Features\Notfallkontakte\Domain\Internal\ReplaceFailure;
use Kcms\Features\Notfallkontakte\Domain\Model\Contact;
use Kcms\Features\Notfallkontakte\Domain\Model\ContactDraft;
use Psr\Log\LoggerInterface;

/**
 * The members' emergency contacts. Members are references to the feature
 * that owns them. Reading needs notfallkontakte.all.view, changing
 * notfallkontakte.all.manage; for the caller's own member,
 * notfallkontakte.own.view and notfallkontakte.own.manage suffice, which
 * every principal holds. A member the caller may not see answers as
 * unknown (ADR 039).
 */
final class NotfallkontakteFacade
{
    private ?NotfallkontakteAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
        private readonly MemberDirectory $members,
    ) {}

    /**
     * The member's emergency contacts section on the profile page, with
     * whether the caller may change it.
     */
    #[\NoDiscard]
    public function profile(string $memberRef): ContactsProfileView|ProfileFailure
    {
        $principal = $this->security->principal();
        $denied = $this->security->require(OwnMember::required($principal, $memberRef, NotfallkontaktePermission::OwnView, NotfallkontaktePermission::AllView));
        if (null !== $denied) {
            return new ProfileDenied($denied->principalIsAnonymous);
        }
        $visible = $this->members->isVisible($memberRef);
        if (true !== $visible) {
            return $visible instanceof IsVisibleFailure ? ProfileUnavailable::MembersUnavailable : ProfileRefused::UnknownMember;
        }

        return $this->view($principal, $memberRef) ?? ProfileUnavailable::DatabaseFailed;
    }

    /**
     * Replaces all of the member's contacts with at most 20 others, in
     * their order.
     * Contacts with an ID keep it; the member's contacts left out are
     * removed.
     *
     * @param list<ContactInput> $contacts
     */
    #[\NoDiscard]
    public function saveContacts(string $memberRef, array $contacts): ContactsProfileView|SaveContactsFailure
    {
        $principal = $this->security->principal();
        $denied = $this->security->require(OwnMember::required($principal, $memberRef, NotfallkontaktePermission::OwnManage, NotfallkontaktePermission::AllManage));
        if (null !== $denied) {
            return new SaveContactsDenied($denied->principalIsAnonymous);
        }
        $visible = $this->members->isVisible($memberRef);
        if (true !== $visible) {
            return $visible instanceof IsVisibleFailure ? SaveContactsRefused::MembersUnavailable : SaveContactsRefused::UnknownMember;
        }
        $refused = $this->assembly()->contacts()->replace($memberRef, array_map(
            static fn (ContactInput $input): ContactDraft => new ContactDraft($input->id, $input->name, $input->phone, $input->email, $input->comment),
            $contacts,
        ));
        if (null !== $refused) {
            return match ($refused) {
                ReplaceFailure::TooManyContacts => SaveContactsRefused::TooManyContacts,
                ReplaceFailure::NameMissing => SaveContactsRefused::NameMissing,
                ReplaceFailure::TooLong => SaveContactsRefused::TooLong,
                ReplaceFailure::EmailMalformed => SaveContactsRefused::EmailMalformed,
                ReplaceFailure::UnknownContact => SaveContactsRefused::UnknownContact,
                ReplaceFailure::RandomnessFailed => SaveContactsRefused::RandomnessFailed,
                ReplaceFailure::DatabaseFailed => SaveContactsRefused::DatabaseFailed,
            };
        }

        return $this->view($principal, $memberRef) ?? SaveContactsRefused::DatabaseFailed;
    }

    /**
     * Removes all contacts of a deleted member. Needs
     * notfallkontakte.all.manage.
     */
    #[\NoDiscard]
    public function forgetMember(string $memberRef): ?ForgetMemberFailure
    {
        $denied = $this->security->require(NotfallkontaktePermission::AllManage);
        if (null !== $denied) {
            return new ForgetMemberDenied($denied->principalIsAnonymous);
        }

        return match ($this->assembly()->contacts()->forget($memberRef)) {
            null => null,
            ForgetFailure::DatabaseFailed => ForgetMemberUnavailable::DatabaseFailed,
        };
    }

    /**
     * The section after the permission check, or null if the database
     * failed, which the public methods map to their own failure.
     */
    private function view(Principal $principal, string $memberRef): ?ContactsProfileView
    {
        $contacts = $this->assembly()->contacts()->ofMember($memberRef);
        if ($contacts instanceof ContactsOfFailure) {
            return null;
        }

        return new ContactsProfileView(
            array_map(static fn (Contact $contact): ContactView => new ContactView($contact->id, $contact->name, $contact->phone, $contact->email, $contact->comment), $contacts),
            $principal->holds(OwnMember::required($principal, $memberRef, NotfallkontaktePermission::OwnManage, NotfallkontaktePermission::AllManage)),
        );
    }

    private function assembly(): NotfallkontakteAssembly
    {
        return $this->assembly ??= new NotfallkontakteAssembly($this->persistence, $this->logger);
    }
}

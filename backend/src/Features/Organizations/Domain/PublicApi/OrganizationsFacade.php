<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Organizations\Domain\Internal\Assembly\OrganizationsAssembly;
use Kcms\Features\Organizations\Domain\Internal\OrganizationFailure as RegisterOrganizationFailure;
use Kcms\Features\Organizations\Domain\Internal\OrganizationSummariesFailure;
use Kcms\Features\Organizations\Domain\Model\ColourRef;
use Kcms\Features\Organizations\Domain\Model\Colours;
use Kcms\Features\Organizations\Domain\Model\ContactDetails;
use Kcms\Features\Organizations\Domain\Model\OrganizationLink;
use Kcms\Features\Organizations\Domain\Model\OrganizationSummary;
use Psr\Log\LoggerInterface;

/**
 * The register of Korporationen (PRD 015): Verbindungen, Ortszirkel, and
 * Ortskartelle with their colours. Seeing the register needs
 * organizations.view; its contact details also need
 * organizations.contacts.
 */
final class OrganizationsFacade
{
    private ?OrganizationsAssembly $assembly = null;

    public function __construct(
        private readonly Persistence $persistence,
        private readonly Security $security,
        private readonly LoggerInterface $logger,
    ) {}

    /**
     * Every organization with its colours and without its contact
     * details, by name.
     */
    #[\NoDiscard]
    public function list(): ListOrganizationsFailure|OrganizationSummaries
    {
        $denied = $this->security->require(OrganizationsPermission::View);
        if (null !== $denied) {
            return new ListOrganizationsDenied($denied->principalIsAnonymous);
        }
        $summaries = $this->assembly()->register()->summaries();
        if ($summaries instanceof OrganizationSummariesFailure) {
            return ListOrganizationsUnavailable::DatabaseFailed;
        }

        return new OrganizationSummaries(array_map(self::summary(...), $summaries));
    }

    /**
     * The organization with the slug, with its colours, history, and
     * texts, and with its contact details only for a caller who holds
     * organizations.contacts.
     */
    #[\NoDiscard]
    public function organization(string $slug): OrganizationFailure|OrganizationView
    {
        $denied = $this->security->require(OrganizationsPermission::View);
        if (null !== $denied) {
            return new OrganizationDenied($denied->principalIsAnonymous);
        }
        $organization = $this->assembly()->register()->organization($slug);
        if ($organization instanceof RegisterOrganizationFailure) {
            return match ($organization) {
                RegisterOrganizationFailure::UnknownOrganization => OrganizationRefused::UnknownOrganization,
                RegisterOrganizationFailure::DatabaseFailed => OrganizationUnavailable::DatabaseFailed,
            };
        }
        $founded = $organization->founded;

        return new OrganizationView(
            self::summary($organization->summary),
            null === $founded ? null : new FoundingDateView($founded->year, $founded->month, $founded->day),
            $organization->website,
            $organization->motto,
            $organization->colourVerse,
            $organization->anthem,
            $organization->foxVerse,
            null === $organization->mother ? null : self::link($organization->mother),
            null === $organization->mergedInto ? null : self::link($organization->mergedInto),
            array_map(self::link(...), $organization->daughters),
            array_map(self::link(...), $organization->mergedFrom),
            $this->security->principal()->holds(OrganizationsPermission::Contacts) ? self::contact($organization->contact) : null,
        );
    }

    private static function summary(OrganizationSummary $summary): OrganizationSummaryView
    {
        return new OrganizationSummaryView(
            $summary->id,
            $summary->slug,
            $summary->name,
            $summary->abbreviation,
            $summary->type,
            $summary->city,
            $summary->umbrella,
            $summary->umbrellaNumber,
            $summary->status->value,
            null === $summary->colours ? null : self::colours($summary->colours),
        );
    }

    private static function colours(Colours $colours): ColoursView
    {
        return new ColoursView(
            array_map(self::colour(...), $colours->stripes),
            null === $colours->ground ? null : self::colour($colours->ground),
            null === $colours->percussionTop ? null : self::colour($colours->percussionTop),
            null === $colours->percussionBottom ? null : self::colour($colours->percussionBottom),
        );
    }

    private static function colour(ColourRef $colour): ColourView
    {
        return new ColourView($colour->id, $colour->name, $colour->adjective, $colour->invariable, $colour->drawing);
    }

    private static function link(OrganizationLink $link): OrganizationLinkView
    {
        return new OrganizationLinkView($link->id, $link->slug, $link->type, $link->name, $link->city);
    }

    private static function contact(ContactDetails $contact): ContactDetailsView
    {
        return new ContactDetailsView($contact->addressExtra, $contact->street, $contact->postalCode, $contact->locality, $contact->phone, $contact->email);
    }

    private function assembly(): OrganizationsAssembly
    {
        return $this->assembly ??= new OrganizationsAssembly($this->persistence, $this->logger);
    }
}

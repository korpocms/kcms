<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\PublicApi;

use Kcms\Core\Database\PublicApi\Persistence;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Organizations\Domain\Internal\Assembly\OrganizationsAssembly;
use Kcms\Features\Organizations\Domain\Internal\OrganizationSummariesFailure;
use Kcms\Features\Organizations\Domain\Model\ColourRef;
use Kcms\Features\Organizations\Domain\Model\Colours;
use Kcms\Features\Organizations\Domain\Model\OrganizationSummary;
use Psr\Log\LoggerInterface;

/**
 * The register of Korporationen (PRD 015): Verbindungen, Ortszirkel, and
 * Ortskartelle with their colours. Seeing the register needs
 * organizations.view.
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

    private function assembly(): OrganizationsAssembly
    {
        return $this->assembly ??= new OrganizationsAssembly($this->persistence, $this->logger);
    }
}

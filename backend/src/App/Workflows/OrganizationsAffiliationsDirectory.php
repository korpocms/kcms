<?php

declare(strict_types=1);

namespace Kcms\App\Workflows;

use Kcms\Core\Security\PublicApi\DelegateFailure;
use Kcms\Core\Security\PublicApi\Security;
use Kcms\Features\Affiliations\Domain\Extensions\DirectoryColour;
use Kcms\Features\Affiliations\Domain\Extensions\DirectoryColours;
use Kcms\Features\Affiliations\Domain\Extensions\DirectoryOrganization;
use Kcms\Features\Affiliations\Domain\Extensions\OrganizationDirectory;
use Kcms\Features\Affiliations\Domain\Extensions\OrganizationsFailure;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsPermission;
use Kcms\Features\Organizations\Domain\PublicApi\ColoursView;
use Kcms\Features\Organizations\Domain\PublicApi\ColourView;
use Kcms\Features\Organizations\Domain\PublicApi\ListOrganizationsFailure;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsFacade;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationsPermission;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationSummaries;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationSummaryView;

/**
 * The organizations of the register for the Affiliations feature. Whoever
 * sees a membership, even only the own ones, sees the name and the
 * colours of its organization (PRD 017), so affiliations.own.view, which
 * every Affiliations permission includes, lends organizations.view for
 * reading them.
 */
final readonly class OrganizationsAffiliationsDirectory implements OrganizationDirectory
{
    public function __construct(
        private OrganizationsFacade $organizations,
        private Security $security,
    ) {}

    #[\NoDiscard]
    public function organizations(): array|OrganizationsFailure
    {
        $organizations = $this->security->delegate(AffiliationsPermission::OwnView, [OrganizationsPermission::View], fn (): ListOrganizationsFailure|OrganizationSummaries => $this->organizations->list());
        if ($organizations instanceof DelegateFailure || $organizations instanceof ListOrganizationsFailure) {
            return OrganizationsFailure::Failed;
        }

        return array_map(
            static fn (OrganizationSummaryView $organization, string $name): DirectoryOrganization => new DirectoryOrganization(
                $organization->id,
                $name,
                null === $organization->colours ? null : self::colours($organization->colours),
            ),
            $organizations->organizations,
            OrganizationNames::of($organizations->organizations),
        );
    }

    private static function colours(ColoursView $colours): DirectoryColours
    {
        return new DirectoryColours(
            array_map(self::colour(...), $colours->stripes),
            null === $colours->ground ? null : self::colour($colours->ground),
            null === $colours->percussionTop ? null : self::colour($colours->percussionTop),
            null === $colours->percussionBottom ? null : self::colour($colours->percussionBottom),
        );
    }

    private static function colour(ColourView $colour): DirectoryColour
    {
        return new DirectoryColour($colour->id, $colour->name, $colour->adjective, $colour->invariable, $colour->drawing);
    }
}

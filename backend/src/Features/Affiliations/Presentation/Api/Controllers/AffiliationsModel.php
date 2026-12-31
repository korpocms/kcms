<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsView;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationView;
use Kcms\Features\Affiliations\Domain\PublicApi\ColoursView;
use Kcms\Features\Affiliations\Domain\PublicApi\ColourView;
use Kcms\Features\Affiliations\Domain\PublicApi\OrganizationView;
use Kcms\Features\Affiliations\Presentation\Api\Models\Affiliation;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationColour;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationOrganization;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationOrganizationColours;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationOrganizationColoursGround;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationOrganizationColoursPercussionBottom;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationOrganizationColoursPercussionTop;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationsErrorCode;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationsProfile;

/**
 * Maps affiliations, organizations, and refusals to the API (ADR 032).
 */
final class AffiliationsModel
{
    private function __construct() {}

    public static function profile(AffiliationsView $view): AffiliationsProfile
    {
        return new AffiliationsProfile(
            array_map(
                static fn (AffiliationView $affiliation): Affiliation => new Affiliation($affiliation->id, self::organization($affiliation->organization)),
                $view->affiliations,
            ),
            $view->canEdit,
        );
    }

    public static function organization(OrganizationView $organization): AffiliationOrganization
    {
        return new AffiliationOrganization($organization->id, $organization->name, null === $organization->colours ? null : self::colours($organization->colours));
    }

    public static function unknownMember(): Problem
    {
        return Problem::businessError(AffiliationsErrorCode::UnknownMember->value, 'No member has this ID.');
    }

    public static function unknownOrganization(): Problem
    {
        return Problem::businessError(AffiliationsErrorCode::UnknownOrganization->value, 'The register has no organization with this ID.');
    }

    public static function alreadyAffiliated(): Problem
    {
        return Problem::businessError(AffiliationsErrorCode::AlreadyAffiliated->value, 'The member already has a membership in this organization.');
    }

    private static function colours(ColoursView $colours): AffiliationOrganizationColours
    {
        $ground = $colours->ground;
        $top = $colours->percussionTop;
        $bottom = $colours->percussionBottom;

        return new AffiliationOrganizationColours(
            array_map(static fn (ColourView $stripe): AffiliationColour => new AffiliationColour($stripe->id, $stripe->name, $stripe->adjective, $stripe->invariable, $stripe->drawing), $colours->stripes),
            null === $ground ? null : new AffiliationOrganizationColoursGround($ground->id, $ground->name, $ground->adjective, $ground->invariable, $ground->drawing),
            null === $top ? null : new AffiliationOrganizationColoursPercussionTop($top->id, $top->name, $top->adjective, $top->invariable, $top->drawing),
            null === $bottom ? null : new AffiliationOrganizationColoursPercussionBottom($bottom->id, $bottom->name, $bottom->adjective, $bottom->invariable, $bottom->drawing),
        );
    }
}

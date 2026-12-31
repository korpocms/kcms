<?php

declare(strict_types=1);

namespace Kcms\Features\Affiliations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Core\Http\PublicApi\RequestViolation;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationsView;
use Kcms\Features\Affiliations\Domain\PublicApi\AffiliationView;
use Kcms\Features\Affiliations\Domain\PublicApi\ColoursView;
use Kcms\Features\Affiliations\Domain\PublicApi\ColourView;
use Kcms\Features\Affiliations\Domain\PublicApi\OrganizationMemberView;
use Kcms\Features\Affiliations\Domain\PublicApi\OrganizationView;
use Kcms\Features\Affiliations\Domain\PublicApi\StepRefused;
use Kcms\Features\Affiliations\Domain\PublicApi\StepRejection;
use Kcms\Features\Affiliations\Domain\PublicApi\StepView;
use Kcms\Features\Affiliations\Presentation\Api\Models\Affiliation;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationColour;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationOrganization;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationOrganizationColours;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationOrganizationColoursGround;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationOrganizationColoursPercussionBottom;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationOrganizationColoursPercussionTop;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationsErrorCode;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationsOrganizationMember;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationsProfile;
use Kcms\Features\Affiliations\Presentation\Api\Models\AffiliationStep;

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
                static fn (AffiliationView $affiliation): Affiliation => new Affiliation(
                    $affiliation->id,
                    self::organization($affiliation->organization),
                    $affiliation->endedIn,
                    self::stepModels($affiliation->steps),
                ),
                $view->affiliations,
            ),
            $view->canEdit,
        );
    }

    /**
     * @param list<AffiliationStep> $steps
     *
     * @return list<StepView>
     */
    public static function steps(array $steps): array
    {
        return array_map(static fn (AffiliationStep $step): StepView => new StepView($step->semester, $step->title, $step->note), $steps);
    }

    public static function organization(OrganizationView $organization): AffiliationOrganization
    {
        return new AffiliationOrganization($organization->id, $organization->name, null === $organization->colours ? null : self::colours($organization->colours));
    }

    public static function member(OrganizationMemberView $member): AffiliationsOrganizationMember
    {
        return new AffiliationsOrganizationMember(
            $member->memberId,
            $member->name,
            self::stepModels($member->steps),
            $member->endedIn,
        );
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

    public static function unknownAffiliation(): Problem
    {
        return Problem::businessError(AffiliationsErrorCode::UnknownAffiliation->value, 'The member has no membership with this ID.');
    }

    public static function stepAfterEnd(): Problem
    {
        return Problem::businessError(AffiliationsErrorCode::StepAfterEnd->value, 'A step lies after the semester the membership ended in.');
    }

    public static function endInvalid(): Problem
    {
        return Problem::fromViolations([new RequestViolation('/endedIn', 'The semester is a year from 1945 on and S or W, such as 2014W.')]);
    }

    public static function tooManySteps(): Problem
    {
        return Problem::fromViolations([new RequestViolation('/steps', 'A membership has at most 50 steps.')]);
    }

    public static function stepRefused(StepRefused $refused): Problem
    {
        $step = "/steps/{$refused->index}";

        return Problem::fromViolations([match ($refused->reason) {
            StepRejection::SemesterInvalid => new RequestViolation("{$step}/semester", 'The semester is a year from 1945 on and S or W, such as 2014W.'),
            StepRejection::TitleInvalid => new RequestViolation("{$step}/title", 'The title has 1 to 100 characters and is not blank.'),
            StepRejection::NoteTooLong => new RequestViolation("{$step}/note", 'The note has at most 500 characters.'),
        }]);
    }

    /**
     * @param list<StepView> $steps
     *
     * @return list<AffiliationStep>
     */
    private static function stepModels(array $steps): array
    {
        return array_map(static fn (StepView $step): AffiliationStep => new AffiliationStep($step->semester, $step->title, $step->note), $steps);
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

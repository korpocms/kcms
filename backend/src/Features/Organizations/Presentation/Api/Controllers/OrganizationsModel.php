<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api\Controllers;

use Kcms\Features\Organizations\Domain\PublicApi\ColoursView;
use Kcms\Features\Organizations\Domain\PublicApi\ColourView;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationSummaryView;
use Kcms\Features\Organizations\Presentation\Api\Models\ColourRef;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationSummary;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationSummaryColours;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationSummaryColoursGround;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationSummaryColoursPercussionBottom;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationSummaryColoursPercussionTop;

/**
 * Maps organizations and their colours to the API (ADR 032).
 */
final class OrganizationsModel
{
    private function __construct() {}

    public static function summary(OrganizationSummaryView $organization): OrganizationSummary
    {
        return new OrganizationSummary(
            $organization->id,
            $organization->slug,
            $organization->type,
            $organization->name,
            $organization->abbreviation,
            $organization->city,
            $organization->umbrella,
            $organization->umbrellaNumber,
            $organization->status,
            null === $organization->colours ? null : self::colours($organization->colours),
        );
    }

    private static function colours(ColoursView $colours): OrganizationSummaryColours
    {
        $ground = $colours->ground;
        $top = $colours->percussionTop;
        $bottom = $colours->percussionBottom;

        return new OrganizationSummaryColours(
            array_map(static fn (ColourView $colour): ColourRef => new ColourRef($colour->id, $colour->name, $colour->adjective, $colour->invariable, $colour->drawing), $colours->stripes),
            null === $ground ? null : new OrganizationSummaryColoursGround($ground->id, $ground->name, $ground->adjective, $ground->invariable, $ground->drawing),
            null === $top ? null : new OrganizationSummaryColoursPercussionTop($top->id, $top->name, $top->adjective, $top->invariable, $top->drawing),
            null === $bottom ? null : new OrganizationSummaryColoursPercussionBottom($bottom->id, $bottom->name, $bottom->adjective, $bottom->invariable, $bottom->drawing),
        );
    }
}

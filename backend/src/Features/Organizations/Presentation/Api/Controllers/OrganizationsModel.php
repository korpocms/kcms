<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Organizations\Domain\PublicApi\ColoursView;
use Kcms\Features\Organizations\Domain\PublicApi\ColourView;
use Kcms\Features\Organizations\Domain\PublicApi\ImportFileProblem;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationLinkView;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationSummaryView;
use Kcms\Features\Organizations\Domain\PublicApi\OrganizationView;
use Kcms\Features\Organizations\Domain\PublicApi\PaletteColourView;
use Kcms\Features\Organizations\Presentation\Api\Models\Colour;
use Kcms\Features\Organizations\Presentation\Api\Models\ColourRef;
use Kcms\Features\Organizations\Presentation\Api\Models\Organization;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationColours;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationColoursGround;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationColoursPercussionBottom;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationColoursPercussionTop;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationContact;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationFounded;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationLink;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationMergedInto;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationMother;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationsErrorCode;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationSummary;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationSummaryColours;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationSummaryColoursGround;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationSummaryColoursPercussionBottom;
use Kcms\Features\Organizations\Presentation\Api\Models\OrganizationSummaryColoursPercussionTop;

/**
 * Maps organizations and their colours to the API, and its refusals to
 * problems (ADR 032).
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

    public static function organization(OrganizationView $organization): Organization
    {
        $summary = $organization->summary;
        $founded = $organization->founded;
        $mother = $organization->mother;
        $mergedInto = $organization->mergedInto;
        $contact = $organization->contact;

        return new Organization(
            $summary->id,
            $summary->slug,
            $summary->type,
            $summary->name,
            $summary->abbreviation,
            $summary->city,
            $summary->umbrella,
            $summary->umbrellaNumber,
            $summary->status,
            null === $summary->colours ? null : self::organizationColours($summary->colours),
            null === $founded ? null : new OrganizationFounded($founded->year, $founded->month, $founded->day),
            $organization->website,
            $organization->motto,
            $organization->colourVerse,
            $organization->anthem,
            $organization->foxVerse,
            null === $mother ? null : new OrganizationMother($mother->id, $mother->slug, $mother->type, $mother->name, $mother->city),
            null === $mergedInto ? null : new OrganizationMergedInto($mergedInto->id, $mergedInto->slug, $mergedInto->type, $mergedInto->name, $mergedInto->city),
            array_map(self::link(...), $organization->daughters),
            array_map(self::link(...), $organization->mergedFrom),
            null === $contact ? null : new OrganizationContact($contact->addressExtra, $contact->street, $contact->postalCode, $contact->locality, $contact->phone, $contact->email),
        );
    }

    public static function colour(PaletteColourView $colour): Colour
    {
        return new Colour($colour->id, $colour->name, $colour->aliases, $colour->adjective, $colour->invariable, $colour->drawing, $colour->usage);
    }

    /**
     * A refused file to import: the code names what is wrong, and the one
     * invalid field points to the place in the file, below the part file
     * (ADR 032).
     *
     * @param list<int|string> $location
     */
    public static function invalidImportFile(array $location, ImportFileProblem $problem): Problem
    {
        [$code, $detail] = match ($problem) {
            ImportFileProblem::NotJson => [OrganizationsErrorCode::ImportNotJson, 'The file is not JSON.'],
            ImportFileProblem::UnknownFormat => [OrganizationsErrorCode::ImportUnknownFormat, 'The file is not in the format kcms.organizations.'],
            ImportFileProblem::UnsupportedVersion => [OrganizationsErrorCode::ImportUnsupportedVersion, 'The version of the file is not 1.'],
            ImportFileProblem::MissingField => [OrganizationsErrorCode::ImportMissingField, 'A required field is missing or empty.'],
            ImportFileProblem::WrongType => [OrganizationsErrorCode::ImportWrongType, 'A field has the wrong type.'],
            ImportFileProblem::InvalidValue => [OrganizationsErrorCode::ImportInvalidValue, 'A value is not allowed.'],
            ImportFileProblem::DuplicateKey => [OrganizationsErrorCode::ImportDuplicateKey, 'Another entry has the same key.'],
        };
        $pointer = '/file'.implode('', array_map(static fn (int|string $segment): string => '/'.str_replace(['~', '/'], ['~0', '~1'], (string) $segment), $location));

        return new Problem(422, 'Unprocessable Content', $detail, code: $code->value, errors: [['pointer' => $pointer, 'detail' => $detail]]);
    }

    public static function unknownOrganization(): Problem
    {
        return Problem::businessError(OrganizationsErrorCode::UnknownOrganization->value, 'No organization has this slug or ID.');
    }

    public static function unknownColour(): Problem
    {
        return Problem::businessError(OrganizationsErrorCode::UnknownColour->value, 'A colour is not in the palette.');
    }

    public static function invalidColours(): Problem
    {
        return Problem::businessError(OrganizationsErrorCode::InvalidColours->value, 'The colours need two to four stripes and a Perkussion at both ends or at neither.');
    }

    public static function invalidFoundingDate(): Problem
    {
        return Problem::businessError(OrganizationsErrorCode::InvalidFoundingDate->value, 'The founding date does not exist.');
    }

    public static function motherCycle(): Problem
    {
        return Problem::businessError(OrganizationsErrorCode::MotherCycle->value, 'The organization would be a mother of itself.');
    }

    public static function invalidMergedInto(): Problem
    {
        return Problem::businessError(OrganizationsErrorCode::InvalidMergedInto->value, 'Only a merged organization merged into another one.');
    }

    public static function stillReferenced(): Problem
    {
        return Problem::businessError(OrganizationsErrorCode::StillReferenced->value, 'Another record refers to this organization.');
    }

    public static function unknownPaletteColour(): Problem
    {
        return Problem::businessError(OrganizationsErrorCode::UnknownColour->value, 'No colour of the palette has this ID.');
    }

    public static function nameTaken(): Problem
    {
        return Problem::businessError(OrganizationsErrorCode::NameTaken->value, 'Another colour has this name or alias.');
    }

    public static function aliasTaken(): Problem
    {
        return Problem::businessError(OrganizationsErrorCode::AliasTaken->value, 'An alias is the colour\'s own name, or another colour\'s name or alias.');
    }

    public static function invalidDrawing(): Problem
    {
        return Problem::businessError(OrganizationsErrorCode::InvalidDrawing->value, 'The drawing colour must be a hash sign and six hex digits.');
    }

    public static function colourInUse(): Problem
    {
        return Problem::businessError(OrganizationsErrorCode::InUse->value, 'An organization uses this colour.');
    }

    private static function link(OrganizationLinkView $link): OrganizationLink
    {
        return new OrganizationLink($link->id, $link->slug, $link->type, $link->name, $link->city);
    }

    // The same colours as in the list, in the models the page's schema generates.
    private static function organizationColours(ColoursView $colours): OrganizationColours
    {
        $ground = $colours->ground;
        $top = $colours->percussionTop;
        $bottom = $colours->percussionBottom;

        return new OrganizationColours(
            array_map(self::colourRef(...), $colours->stripes),
            null === $ground ? null : new OrganizationColoursGround($ground->id, $ground->name, $ground->adjective, $ground->invariable, $ground->drawing),
            null === $top ? null : new OrganizationColoursPercussionTop($top->id, $top->name, $top->adjective, $top->invariable, $top->drawing),
            null === $bottom ? null : new OrganizationColoursPercussionBottom($bottom->id, $bottom->name, $bottom->adjective, $bottom->invariable, $bottom->drawing),
        );
    }

    private static function colourRef(ColourView $colour): ColourRef
    {
        return new ColourRef($colour->id, $colour->name, $colour->adjective, $colour->invariable, $colour->drawing);
    }

    private static function colours(ColoursView $colours): OrganizationSummaryColours
    {
        $ground = $colours->ground;
        $top = $colours->percussionTop;
        $bottom = $colours->percussionBottom;

        return new OrganizationSummaryColours(
            array_map(self::colourRef(...), $colours->stripes),
            null === $ground ? null : new OrganizationSummaryColoursGround($ground->id, $ground->name, $ground->adjective, $ground->invariable, $ground->drawing),
            null === $top ? null : new OrganizationSummaryColoursPercussionTop($top->id, $top->name, $top->adjective, $top->invariable, $top->drawing),
            null === $bottom ? null : new OrganizationSummaryColoursPercussionBottom($bottom->id, $bottom->name, $bottom->adjective, $bottom->invariable, $bottom->drawing),
        );
    }
}

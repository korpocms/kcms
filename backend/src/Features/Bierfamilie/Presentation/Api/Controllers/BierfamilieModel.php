<?php

declare(strict_types=1);

namespace Kcms\Features\Bierfamilie\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Bierfamilie\Domain\PublicApi\BierfamilieView;
use Kcms\Features\Bierfamilie\Domain\PublicApi\RelativeView;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\BierfamilieErrorCode;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\BierfamilieProfile;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\BierfamilieProfileLeibbursch;
use Kcms\Features\Bierfamilie\Presentation\Api\Models\BierfamilieProfileLeibfuechseItem;

/**
 * Maps Bierfamilie sections and refused Leibburschen to the API (ADR 032).
 */
final class BierfamilieModel
{
    private function __construct() {}

    public static function profile(BierfamilieView $view): BierfamilieProfile
    {
        $leibbursch = $view->leibbursch;

        return new BierfamilieProfile(
            null === $leibbursch ? null : new BierfamilieProfileLeibbursch($leibbursch->memberId, $leibbursch->name, $leibbursch->since),
            array_map(
                static fn (RelativeView $leibfux): BierfamilieProfileLeibfuechseItem => new BierfamilieProfileLeibfuechseItem($leibfux->memberId, $leibfux->name, $leibfux->since),
                $view->leibfuechse,
            ),
            $view->canEditLeibbursch,
        );
    }

    public static function unknownMember(): Problem
    {
        return Problem::businessError(BierfamilieErrorCode::UnknownMember->value, 'No member has this ID.');
    }

    public static function selfAsLeibbursch(): Problem
    {
        return Problem::businessError(BierfamilieErrorCode::SelfAsLeibbursch->value, 'A member cannot be their own Leibbursch.');
    }

    public static function leibfuxAsLeibbursch(): Problem
    {
        return Problem::businessError(BierfamilieErrorCode::LeibfuxAsLeibbursch->value, 'A Leibfux of the member, or one of theirs, cannot be their Leibbursch.');
    }

    public static function missingSince(): Problem
    {
        return Problem::businessError(BierfamilieErrorCode::MissingSince->value, 'A Leibbursch needs the day the link began.');
    }
}

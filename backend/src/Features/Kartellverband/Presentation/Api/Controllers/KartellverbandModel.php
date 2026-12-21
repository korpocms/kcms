<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\HttpProblem;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberFailed;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvNumberProblem;
use Kcms\Features\Kartellverband\Domain\PublicApi\KvProfileView;
use Kcms\Features\Kartellverband\Presentation\Api\Models\KartellverbandErrorCode;
use Kcms\Features\Kartellverband\Presentation\Api\Models\KvProfile;

/**
 * Maps KV sections and refused numbers to the API (ADR 032).
 */
final class KartellverbandModel
{
    private function __construct() {}

    public static function profile(KvProfileView $profile): KvProfile
    {
        return new KvProfile($profile->number->kvNumber, $profile->number->link, $profile->canEdit);
    }

    public static function problem(KvNumberFailed $failed): HttpProblem
    {
        $code = match ($failed->problem) {
            KvNumberProblem::Malformed => KartellverbandErrorCode::Malformed,
            KvNumberProblem::Taken => KartellverbandErrorCode::Taken,
        };

        return new HttpProblem(Problem::businessError($code->value, $failed->getMessage()), $failed);
    }
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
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

    public static function malformed(): Problem
    {
        return Problem::businessError(KartellverbandErrorCode::Malformed->value, 'A KV number is one capital letter followed by one to four digits.');
    }

    public static function taken(): Problem
    {
        return Problem::businessError(KartellverbandErrorCode::Taken->value, 'Another member has this KV number.');
    }
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\HttpProblem;
use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Packages\Domain\PublicApi\PackagesFailed;
use Kcms\Features\Packages\Domain\PublicApi\PackagesProblem;
use Kcms\Features\Packages\Domain\PublicApi\PluginView;
use Kcms\Features\Packages\Presentation\Api\Models\PackagesErrorCode;
use Kcms\Features\Packages\Presentation\Api\Models\Plugin;

/**
 * Maps plugins and refused plugin operations to the API (ADR 032).
 */
final class PluginModel
{
    private function __construct() {}

    public static function of(PluginView $plugin): Plugin
    {
        return new Plugin($plugin->id, $plugin->version, $plugin->status->value, $plugin->linked, $plugin->problem);
    }

    public static function problem(PackagesFailed $failed): HttpProblem
    {
        $code = match ($failed->problem) {
            PackagesProblem::UnknownPlugin => PackagesErrorCode::UnknownPlugin,
            PackagesProblem::PluginRejected => PackagesErrorCode::PluginRejected,
        };

        return new HttpProblem(Problem::businessError($code->value, $failed->getMessage()), $failed);
    }
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Presentation\Api\Controllers;

use Kcms\Features\Association\Domain\PublicApi\AssociationSettings as SettingsView;
use Kcms\Features\Association\Presentation\Api\Models\AssociationSettings;

/**
 * The response model of the general settings.
 */
final class SettingsModel
{
    private function __construct() {}

    public static function of(SettingsView $settings): AssociationSettings
    {
        return new AssociationSettings($settings->name, $settings->addresses, $settings->faviconVersion, $settings->theme->value);
    }
}

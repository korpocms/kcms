<?php

declare(strict_types=1);

namespace Kcms\Features\System\Presentation\Api\Controllers;

use Kcms\Features\System\Domain\PublicApi\MailHeaderEntry;
use Kcms\Features\System\Domain\PublicApi\MailSettingsView;
use Kcms\Features\System\Presentation\Api\Models\MailHeader;
use Kcms\Features\System\Presentation\Api\Models\MailSettings;

/**
 * The response model of the mail settings, without the password.
 */
final class MailSettingsModel
{
    private function __construct() {}

    public static function of(MailSettingsView $settings): MailSettings
    {
        return new MailSettings(
            $settings->configured,
            $settings->host,
            $settings->port,
            $settings->encryption->value,
            $settings->username,
            $settings->passwordSet,
            $settings->senderAddress,
            array_map(static fn (MailHeaderEntry $header): MailHeader => new MailHeader($header->name, $header->value), $settings->headers),
            $settings->batchSize,
        );
    }
}

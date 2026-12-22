<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * The mail settings, or none while no mail server is configured.
 */
final readonly class MailSettingsLookup
{
    public function __construct(public ?MailSettings $settings) {}
}

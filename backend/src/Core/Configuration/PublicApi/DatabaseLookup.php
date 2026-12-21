<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

/**
 * The database settings of the installation, or none while no database
 * is configured.
 */
final readonly class DatabaseLookup
{
    public function __construct(public ?DatabaseSettings $settings) {}
}

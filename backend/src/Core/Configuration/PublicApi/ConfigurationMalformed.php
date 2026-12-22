<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

/**
 * The file is not a PHP file that returns an array literal.
 */
final readonly class ConfigurationMalformed implements ReadConfigurationFailure
{
    public function __construct(
        public ConfigurationSyntaxError $error,
        public int $line,
    ) {}
}

<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

/**
 * The values of a configuration file, or none if the file does not exist.
 */
final readonly class ConfigurationLookup
{
    /**
     * @param null|array<mixed> $values null if the file does not exist
     */
    public function __construct(public ?array $values) {}
}

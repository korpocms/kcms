<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Association\Fakes;

use Kcms\Core\Configuration\PublicApi\InstanceOrigin;
use Kcms\Features\Association\Domain\Ports\AddressesFailure;
use Kcms\Features\Association\Domain\Ports\InstanceAddresses;
use Kcms\Features\Association\Domain\Ports\ReplaceAddressesFailure;

/**
 * Keeps the addresses in memory and normalizes them like the
 * installation configuration.
 */
final class InMemoryInstanceAddresses implements InstanceAddresses
{
    public int $replacements = 0;

    public bool $configurationFails = false;

    /**
     * @param list<string> $stored
     */
    public function __construct(public array $stored = []) {}

    #[\NoDiscard]
    public function addresses(): AddressesFailure|array
    {
        return $this->configurationFails ? AddressesFailure::ConfigurationFailed : $this->stored;
    }

    #[\NoDiscard]
    public function replace(array $addresses): ?ReplaceAddressesFailure
    {
        if ($this->configurationFails) {
            return ReplaceAddressesFailure::ConfigurationFailed;
        }
        $this->stored = $addresses;
        ++$this->replacements;

        return null;
    }

    public function canonical(string $address): ?string
    {
        return InstanceOrigin::normalize($address);
    }

    public function isLocal(string $address): bool
    {
        return InstanceOrigin::isLocal($address);
    }
}

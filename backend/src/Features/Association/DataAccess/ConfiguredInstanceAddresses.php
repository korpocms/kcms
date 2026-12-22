<?php

declare(strict_types=1);

namespace Kcms\Features\Association\DataAccess;

use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstanceOrigin;
use Kcms\Core\Configuration\PublicApi\InstanceOriginsFailure;
use Kcms\Core\Configuration\PublicApi\WriteInstanceOriginsFailure;
use Kcms\Features\Association\Domain\Ports\AddressesFailure;
use Kcms\Features\Association\Domain\Ports\InstanceAddresses;
use Kcms\Features\Association\Domain\Ports\ReplaceAddressesFailure;
use Psr\Log\LoggerInterface;

/**
 * The addresses as the "origins" of config/instance.php (ADR 019), in
 * the form in which the origin check compares them (ADR 030).
 */
final readonly class ConfiguredInstanceAddresses implements InstanceAddresses
{
    public function __construct(
        private InstallationConfiguration $configuration,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function addresses(): AddressesFailure|array
    {
        $origins = $this->configuration->instanceOrigins();
        if ($origins instanceof InstanceOriginsFailure) {
            $this->logger->error('Reading the instance addresses failed', ['failure' => $origins]);

            return AddressesFailure::ConfigurationFailed;
        }

        return $origins;
    }

    #[\NoDiscard]
    public function replace(array $addresses): ?ReplaceAddressesFailure
    {
        $failure = $this->configuration->writeInstanceOrigins($addresses);
        if ($failure instanceof WriteInstanceOriginsFailure) {
            $this->logger->error('Writing the instance addresses failed', ['failure' => $failure]);

            return ReplaceAddressesFailure::ConfigurationFailed;
        }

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

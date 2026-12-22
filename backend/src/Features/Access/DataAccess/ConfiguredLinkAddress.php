<?php

declare(strict_types=1);

namespace Kcms\Features\Access\DataAccess;

use Kcms\Core\Configuration\PublicApi\InstallationConfiguration;
use Kcms\Core\Configuration\PublicApi\InstanceOriginsFailure;
use Kcms\Features\Access\Domain\Ports\LinkAddress;
use Kcms\Features\Access\Domain\Ports\LinkUrlFailure;
use Psr\Log\LoggerInterface;

/**
 * Password links lead to the first origin of config/instance.php, the
 * instance's main address (ADR 030), never to the Host header of a
 * request, which any client can choose. While no origin is configured,
 * the link is the path alone, which the browser that shows it completes
 * with its own origin.
 */
final readonly class ConfiguredLinkAddress implements LinkAddress
{
    private const string PATH = '/app/password#';

    public function __construct(
        private InstallationConfiguration $configuration,
        private LoggerInterface $logger,
    ) {}

    #[\NoDiscard]
    public function url(#[\SensitiveParameter] string $token): LinkUrlFailure|string
    {
        $origins = $this->configuration->instanceOrigins();
        if ($origins instanceof InstanceOriginsFailure) {
            $this->logger->error('Reading the main address failed', ['failure' => $origins]);

            return LinkUrlFailure::ConfigurationFailed;
        }

        return rtrim($origins[0] ?? '', '/').self::PATH.$token;
    }
}

<?php

declare(strict_types=1);

namespace Kcms\Core\Network\Internal;

/**
 * What outgoing requests of this installation may reach (ADR 024): never
 * the instance's own origins, and private addresses only for the hosts of
 * config/network.php "allowedPrivateHosts", which only development and
 * the update lab set.
 */
final readonly class TargetPolicy
{
    /**
     * @param list<string> $ownOrigins          origins such as "https://verein.example"
     * @param list<string> $allowedPrivateHosts host names, optionally with ":port", that may resolve to private addresses
     */
    public function __construct(
        public array $ownOrigins,
        public array $allowedPrivateHosts,
    ) {}

    public function isOwnOrigin(string $origin): bool
    {
        return in_array(strtolower($origin), array_map(strtolower(...), $this->ownOrigins), true);
    }

    public function allowsPrivateHost(string $host, int $port): bool
    {
        foreach ($this->allowedPrivateHosts as $allowed) {
            $allowed = strtolower($allowed);
            if ($allowed === $host || $allowed === $host.':'.$port) {
                return true;
            }
        }

        return false;
    }
}

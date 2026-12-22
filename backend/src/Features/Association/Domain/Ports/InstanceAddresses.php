<?php

declare(strict_types=1);

namespace Kcms\Features\Association\Domain\Ports;

/**
 * The origins under which the installation is reached, as the
 * installation configuration stores them (ADR 019, ADR 030).
 */
interface InstanceAddresses
{
    /**
     * @return AddressesFailure|list<string> the stored origins; the first is the main address
     */
    #[\NoDiscard]
    public function addresses(): AddressesFailure|array;

    /**
     * @param list<string> $addresses origins in the form of canonical()
     */
    #[\NoDiscard]
    public function replace(array $addresses): ?ReplaceAddressesFailure;

    /**
     * The address in the form in which origins are stored and compared,
     * or null if it is no http(s) origin without a path.
     */
    public function canonical(string $address): ?string;

    /**
     * Whether a canonical address names the local machine, which a
     * browser treats as secure without https.
     */
    public function isLocal(string $address): bool;
}

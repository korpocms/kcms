<?php

declare(strict_types=1);

namespace Kcms\Core\Network\Internal;

/**
 * Refuses outgoing requests to the instance itself, to loopback, private,
 * and reserved addresses (ADR 024), and returns the checked addresses so
 * that the transport connects to exactly those, never to an address a
 * second DNS answer names.
 *
 * Only HTTPS is allowed, except for the hosts the policy allows as
 * private hosts: the update lab and development serve their test
 * repository over plain HTTP inside Docker.
 */
final readonly class LoopbackGuard
{
    private \Closure $resolve;

    /**
     * @param null|\Closure(string): list<string> $resolve the IP addresses of a host name; DNS if null
     */
    public function __construct(
        private TargetPolicy $policy,
        ?\Closure $resolve = null,
    ) {
        $this->resolve = $resolve ?? self::resolveWithDns(...);
    }

    /**
     * @return non-empty-list<string> the addresses the request may connect to
     *
     * @throws RequestFailed if the target is not allowed
     */
    public function check(TargetUrl $url): array
    {
        $allowedPrivate = $this->policy->allowsPrivateHost($url->host, $url->port);
        if ('https' !== $url->scheme && !$allowedPrivate) {
            throw RequestFailed::refused(sprintf('Only HTTPS is allowed, not %s.', $url->scheme));
        }
        if ($this->policy->isOwnOrigin($url->origin())) {
            throw RequestFailed::refused('The target is this instance itself (ADR 024).');
        }

        $addresses = null === self::literalAddress($url->host) ? ($this->resolve)($url->host) : [self::literalAddress($url->host)];
        if ([] === $addresses) {
            throw RequestFailed::unreachable(sprintf('The host %s does not resolve.', $url->host));
        }
        if (!$allowedPrivate) {
            foreach ($addresses as $address) {
                if (!self::isPublicAddress($address)) {
                    throw RequestFailed::refused(sprintf('The host %s resolves to the non-public address %s (ADR 024).', $url->host, $address));
                }
            }
        }

        return $addresses;
    }

    /**
     * Whether the address is a global unicast address: not loopback,
     * private, link-local, shared (CGNAT), documentation, or otherwise
     * reserved. IPv4 addresses mapped into IPv6 are checked as IPv4.
     */
    public static function isPublicAddress(string $address): bool
    {
        if (false === filter_var($address, FILTER_VALIDATE_IP)) {
            return false;
        }
        if (1 === preg_match('/^(?:0*:)*:?ffff:(\d+\.\d+\.\d+\.\d+)$/i', $address, $mapped)) {
            $address = $mapped[1];
        }
        if (str_contains($address, ':')) {
            $packed = inet_pton($address);
            // IPv4-compatible (::a.b.c.d), NAT64 (64:ff9b::/96), 6to4 (2002::/16), and Teredo (2001::/32)
            // embed IPv4 addresses that may be private, so they are refused.
            if (false === $packed || str_starts_with($packed, str_repeat("\0", 12)) || str_starts_with($packed, "\x00\x64\xff\x9b") || str_starts_with($packed, "\x20\x02") || str_starts_with($packed, "\x20\x01\x00\x00")) {
                return false;
            }
        }

        return false !== filter_var($address, FILTER_VALIDATE_IP, FILTER_FLAG_GLOBAL_RANGE);
    }

    /**
     * The address of a host that is an IP literal, without IPv6 brackets.
     */
    private static function literalAddress(string $host): ?string
    {
        $host = trim($host, '[]');

        return false === filter_var($host, FILTER_VALIDATE_IP) ? null : $host;
    }

    /**
     * @return list<string>
     */
    private static function resolveWithDns(string $host): array
    {
        $addresses = gethostbynamel($host) ?: [];
        $records = @dns_get_record($host, DNS_AAAA) ?: [];
        foreach ($records as $record) {
            if (is_string($record['ipv6'] ?? null)) {
                $addresses[] = $record['ipv6'];
            }
        }

        return array_values(array_unique($addresses));
    }
}

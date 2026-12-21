<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\Internal;

use Kcms\Features\Kartellverband\Domain\Model\KvMembership;
use Kcms\Features\Kartellverband\Domain\Model\KvNumberRejected;
use Kcms\Features\Kartellverband\Domain\Ports\KvMembershipStore;

/**
 * The KV numbers of members. A number is one capital letter followed by
 * one to four digits, and belongs to one member only.
 */
final readonly class KvNumbers
{
    public const string PATTERN = '^[A-Z][0-9]{1,4}$';

    // ponytail: a mocked address of the KV's internal area; make it
    // configurable once the real one is known.
    private const string LINK = 'https://kv-intern.example/bundesbrueder/%s';

    public function __construct(private KvMembershipStore $store) {}

    public function numberOf(string $memberRef): ?string
    {
        return $this->store->ofMember($memberRef)?->kvNumber;
    }

    public static function linkOf(string $kvNumber): string
    {
        return sprintf(self::LINK, rawurlencode($kvNumber));
    }

    /**
     * Sets the member's number, or removes it when null or empty.
     *
     * @throws KvNumberRejected if the number is malformed or another member has it
     */
    public function setNumber(string $memberRef, ?string $kvNumber): void
    {
        $kvNumber = trim($kvNumber ?? '');
        if ('' === $kvNumber) {
            $this->store->delete($memberRef);

            return;
        }
        if (1 !== preg_match('/'.self::PATTERN.'/D', $kvNumber)) {
            throw new KvNumberRejected(false, 'A KV number is one capital letter followed by one to four digits.');
        }
        $holder = $this->store->byNumber($kvNumber);
        if (null !== $holder && $holder->memberRef !== $memberRef) {
            throw new KvNumberRejected(true, 'Another member has this KV number.');
        }
        $this->store->save(new KvMembership($memberRef, $kvNumber));
    }
}

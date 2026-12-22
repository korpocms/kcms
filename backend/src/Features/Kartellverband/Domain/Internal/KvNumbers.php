<?php

declare(strict_types=1);

namespace Kcms\Features\Kartellverband\Domain\Internal;

use Kcms\Features\Kartellverband\Domain\Model\KvMembership;
use Kcms\Features\Kartellverband\Domain\Ports\DeleteMembershipFailure;
use Kcms\Features\Kartellverband\Domain\Ports\KvMembershipStore;
use Kcms\Features\Kartellverband\Domain\Ports\MembershipByNumberFailure;
use Kcms\Features\Kartellverband\Domain\Ports\MembershipOfMemberFailure;
use Kcms\Features\Kartellverband\Domain\Ports\SaveMembershipFailure;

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

    #[\NoDiscard]
    public function numberOf(string $memberRef): NumberOfFailure|string
    {
        $membership = $this->store->ofMember($memberRef);
        if ($membership instanceof MembershipOfMemberFailure) {
            return match ($membership) {
                MembershipOfMemberFailure::NotFound => NumberOfFailure::NoNumber,
                MembershipOfMemberFailure::DatabaseFailed => NumberOfFailure::DatabaseFailed,
            };
        }

        return $membership->kvNumber;
    }

    public static function linkOf(string $kvNumber): string
    {
        return sprintf(self::LINK, rawurlencode($kvNumber));
    }

    /**
     * Sets the member's number, or removes it when null or empty.
     */
    #[\NoDiscard]
    public function setNumber(string $memberRef, ?string $kvNumber): ?SetNumberFailure
    {
        $kvNumber = trim($kvNumber ?? '');
        if ('' === $kvNumber) {
            return $this->store->delete($memberRef) instanceof DeleteMembershipFailure ? SetNumberFailure::DatabaseFailed : null;
        }
        if (1 !== preg_match('/'.self::PATTERN.'/D', $kvNumber)) {
            return SetNumberFailure::Malformed;
        }
        $holder = $this->store->byNumber($kvNumber);
        if (MembershipByNumberFailure::DatabaseFailed === $holder) {
            return SetNumberFailure::DatabaseFailed;
        }
        if ($holder instanceof KvMembership && $holder->memberRef !== $memberRef) {
            return SetNumberFailure::Taken;
        }

        return $this->store->save(new KvMembership($memberRef, $kvNumber)) instanceof SaveMembershipFailure ? SetNumberFailure::DatabaseFailed : null;
    }
}

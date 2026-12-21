<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Kartellverband\Domain\Internal;

use Kcms\Features\Kartellverband\Domain\Internal\KvNumbers;
use Kcms\Features\Kartellverband\Domain\Model\KvMembership;
use Kcms\Features\Kartellverband\Domain\Model\KvNumberRejected;
use Kcms\Features\Kartellverband\Domain\Ports\KvMembershipStore;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class KvNumbersTest extends TestCase
{
    private KvNumbers $numbers;

    protected function setUp(): void
    {
        $this->numbers = new KvNumbers(new class implements KvMembershipStore {
            /** @var array<string, string> */
            private array $numbers = [];

            public function ofMember(string $memberRef): ?KvMembership
            {
                return isset($this->numbers[$memberRef]) ? new KvMembership($memberRef, $this->numbers[$memberRef]) : null;
            }

            public function byNumber(string $kvNumber): ?KvMembership
            {
                $memberRef = array_search($kvNumber, $this->numbers, true);

                return false === $memberRef ? null : new KvMembership($memberRef, $kvNumber);
            }

            public function save(KvMembership $membership): void
            {
                $this->numbers[$membership->memberRef] = $membership->kvNumber;
            }

            public function delete(string $memberRef): void
            {
                unset($this->numbers[$memberRef]);
            }
        });
    }

    #[DataProvider('validNumbers')]
    public function testAcceptsOneCapitalLetterWithOneToFourDigits(string $number): void
    {
        $this->numbers->setNumber('m-1', $number);

        self::assertSame(trim($number), $this->numbers->numberOf('m-1'));
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function validNumbers(): iterable
    {
        yield 'one digit' => ['A1'];

        yield 'four digits' => ['Z1234'];

        yield 'surrounding spaces' => [' K42 '];
    }

    #[DataProvider('malformedNumbers')]
    public function testRefusesMalformedNumbers(string $number): void
    {
        $this->expectException(KvNumberRejected::class);

        $this->numbers->setNumber('m-1', $number);
    }

    /**
     * @return iterable<string, array{string}>
     */
    public static function malformedNumbers(): iterable
    {
        yield 'lower case' => ['a123'];

        yield 'five digits' => ['A12345'];

        yield 'no digit' => ['A'];

        yield 'two letters' => ['AB12'];

        yield 'digits first' => ['12A'];

        yield 'line break' => ["A1\n2"];
    }

    public function testANumberBelongsToOneMember(): void
    {
        $this->numbers->setNumber('m-1', 'A12');

        try {
            $this->numbers->setNumber('m-2', 'A12');
            self::fail('The number was given twice.');
        } catch (KvNumberRejected $rejected) {
            self::assertTrue($rejected->taken);
        }
        $this->numbers->setNumber('m-1', 'A12');
        self::assertSame('A12', $this->numbers->numberOf('m-1'));
    }

    public function testAnEmptyNumberRemovesIt(): void
    {
        $this->numbers->setNumber('m-1', 'A12');
        $this->numbers->setNumber('m-1', ' ');

        self::assertNull($this->numbers->numberOf('m-1'));
    }
}

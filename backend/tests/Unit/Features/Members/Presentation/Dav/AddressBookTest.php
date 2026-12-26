<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Members\Presentation\Dav;

use Kcms\Features\Members\Domain\PublicApi\ContactView;
use Kcms\Features\Members\Presentation\Dav\Cards\AddressBook;
use PHPUnit\Framework\TestCase;

/**
 * The versions of the address book and its cards (ADR 046).
 *
 * @internal
 *
 * @coversNothing
 */
final class AddressBookTest extends TestCase
{
    public function testTheSameContactsHaveTheSameVersionInAnyOrder(): void
    {
        $anna = self::contact('m-1', 'Anna');
        $ben = self::contact('m-2', 'Ben');

        self::assertSame(AddressBook::of([$anna, $ben])->version, AddressBook::of([$ben, $anna])->version);
        self::assertSame(AddressBook::of([])->version, AddressBook::of([])->version);
    }

    public function testAChangedPhoneNumberChangesOneCardAndTheVersion(): void
    {
        $before = AddressBook::of([self::contact('m-1', 'Anna'), self::contact('m-2', 'Ben')]);
        $after = AddressBook::of([self::contact('m-1', 'Anna', '0170 1'), self::contact('m-2', 'Ben')]);

        self::assertNotSame($before->card('m-1')?->etag, $after->card('m-1')?->etag);
        self::assertSame($before->card('m-2')?->etag, $after->card('m-2')?->etag);
        self::assertNotSame($before->version, $after->version);
    }

    public function testAddingAndRemovingACardChangesTheVersion(): void
    {
        $versions = [
            AddressBook::of([])->version,
            AddressBook::of([self::contact('m-1', 'Anna')])->version,
            AddressBook::of([self::contact('m-1', 'Anna'), self::contact('m-2', 'Anna')])->version,
        ];

        self::assertSame($versions, array_values(array_unique($versions)));
    }

    public function testAnUnknownMemberHasNoCard(): void
    {
        self::assertNull(AddressBook::of([self::contact('m-1', 'Anna')])->card('m-2'));
    }

    public function testEachStatusIsAGroupOfItsMembers(): void
    {
        $book = AddressBook::of([
            self::contact('m-1', 'Anna', status: ['s-fux', 'Fux']),
            self::contact('m-2', 'Ben', status: ['s-ah', 'Alter Herr']),
            self::contact('m-3', 'Cara', status: ['s-fux', 'Fux']),
            self::contact('m-4', 'Dora'),
        ]);

        $group = $book->card('s-fux');
        self::assertNotNull($group);
        self::assertStringContainsString("FN:Fux\r\nX-ADDRESSBOOKSERVER-KIND:group\r\nX-ADDRESSBOOKSERVER-MEMBER:urn:uuid:m-1\r\nX-ADDRESSBOOKSERVER-MEMBER:urn:uuid:m-3\r\n", $group->vcard);
        self::assertNotNull($book->card('s-ah'));
        self::assertCount(6, $book->cards(), 'Dora has no status and so no group.');
    }

    /**
     * @param ?array{string, string} $status its ID and name
     */
    private static function contact(string $id, string $firstName, ?string $mobile = null, ?array $status = null): ContactView
    {
        return new ContactView($id, $firstName, 'Kontakt', null, $mobile, null, [], $status[0] ?? null, $status[1] ?? null, null);
    }
}

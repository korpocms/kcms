<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Notfallkontakte\Domain\Internal;

use Kcms\Features\Notfallkontakte\Domain\Internal\Contacts;
use Kcms\Features\Notfallkontakte\Domain\Internal\ReplaceFailure;
use Kcms\Features\Notfallkontakte\Domain\Model\Contact;
use Kcms\Features\Notfallkontakte\Domain\Model\ContactDraft;
use Kcms\Tests\Unit\Features\Notfallkontakte\Fakes\FakeContactStore;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class ContactsTest extends TestCase
{
    public function testItTrimsValuesKeepsIdsAndCreatesNewOnes(): void
    {
        $store = self::store([new Contact('c-1', 'Anna', null, null, null)]);

        self::assertNull(new Contacts($store)->replace('m-1', [
            new ContactDraft(null, ' Bernd ', ' ', ' b@example.org ', ''),
            new ContactDraft('c-1', 'Anna Muster', '0151 1234', null, 'Mutter'),
        ]));

        self::assertNotNull($store->saved);
        self::assertCount(2, $store->saved);
        [$new, $kept] = $store->saved;
        self::assertSame(['Bernd', null, 'b@example.org', null], [$new->name, $new->phone, $new->email, $new->comment]);
        self::assertMatchesRegularExpression('/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/', $new->id);
        self::assertSame(['c-1', 'Anna Muster', '0151 1234', 'Mutter'], [$kept->id, $kept->name, $kept->phone, $kept->comment]);
    }

    #[DataProvider('refusals')]
    public function testItRefusesInvalidContactsWithoutSaving(ContactDraft $draft, ReplaceFailure $failure): void
    {
        $store = self::store([new Contact('c-1', 'Anna', null, null, null)]);

        self::assertSame($failure, new Contacts($store)->replace('m-1', [$draft]));
        self::assertNull($store->saved);
    }

    /**
     * @return iterable<string, array{ContactDraft, ReplaceFailure}>
     */
    public static function refusals(): iterable
    {
        yield 'blank name' => [new ContactDraft(null, '  ', null, null, null), ReplaceFailure::NameMissing];

        yield 'long name' => [new ContactDraft(null, str_repeat('ä', 201), null, null, null), ReplaceFailure::TooLong];

        yield 'long phone' => [new ContactDraft(null, 'Anna', str_repeat('1', 51), null, null), ReplaceFailure::TooLong];

        yield 'long comment' => [new ContactDraft(null, 'Anna', null, null, str_repeat('x', 501)), ReplaceFailure::TooLong];

        yield 'malformed e-mail' => [new ContactDraft(null, 'Anna', null, 'anna@', null), ReplaceFailure::EmailMalformed];

        yield 'foreign ID' => [new ContactDraft('c-9', 'Anna', null, null, null), ReplaceFailure::UnknownContact];
    }

    public function testAnIdGivenTwiceIsRefused(): void
    {
        $store = self::store([new Contact('c-1', 'Anna', null, null, null)]);

        self::assertSame(ReplaceFailure::UnknownContact, new Contacts($store)->replace('m-1', [
            new ContactDraft('c-1', 'Anna', null, null, null),
            new ContactDraft('c-1', 'Anna', null, null, null),
        ]));
    }

    public function testAValueAtItsLimitIsAccepted(): void
    {
        $store = self::store([]);

        self::assertNull(new Contacts($store)->replace('m-1', [new ContactDraft(null, str_repeat('ä', 200), str_repeat('1', 50), null, str_repeat('x', 500))]));
    }

    /**
     * @param list<Contact> $current
     */
    private static function store(array $current): FakeContactStore
    {
        return new FakeContactStore($current);
    }
}

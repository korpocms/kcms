<?php

declare(strict_types=1);

namespace Kcms\Tests\Unit\Features\Website\Domain;

use Kcms\Features\Website\Domain\Model\ContactMessage;
use Kcms\Features\Website\Domain\Model\ContactMessageProblem;
use Kcms\Features\Website\Domain\Model\ParseContactMessageFailure;
use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\TestCase;

/**
 * @internal
 *
 * @coversNothing
 */
final class ContactMessageTest extends TestCase
{
    public function testAMessageIsTidied(): void
    {
        $message = ContactMessage::parse(' Jörg O\'Neill ', ' joerg@example.org ', '', "Hallo,\r\n\r\n\tbis bald\n");

        self::assertInstanceOf(ContactMessage::class, $message);
        self::assertSame(['Jörg O\'Neill', 'joerg@example.org', '', "Hallo,\n\n\tbis bald"], [$message->name, $message->email, $message->phone, $message->message]);
    }

    public function testEveryProblemIsNamedAtOnce(): void
    {
        self::assertEquals(
            new ParseContactMessageFailure([ContactMessageProblem::NameMissing, ContactMessageProblem::EmailMissing, ContactMessageProblem::PhoneInvalid, ContactMessageProblem::MessageMissing]),
            ContactMessage::parse(' ', '', str_repeat('1', 51), "\n"),
        );
    }

    #[DataProvider('refused')]
    public function testAValueThatBreaksItsRuleIsRefused(ContactMessageProblem $problem, string $name = 'Gast', string $email = 'gast@example.org', string $phone = '', string $message = 'Hallo'): void
    {
        self::assertEquals(new ParseContactMessageFailure([$problem]), ContactMessage::parse($name, $email, $phone, $message));
    }

    /**
     * @return iterable<string, array{problem: ContactMessageProblem, name?: string, email?: string, phone?: string, message?: string}>
     */
    public static function refused(): iterable
    {
        yield 'header in the name' => ['problem' => ContactMessageProblem::NameInvalid, 'name' => "Gast\r\nBcc: opfer@example.org"];

        yield 'line separator in the name' => ['problem' => ContactMessageProblem::NameInvalid, 'name' => "Gast\u{2028}Bcc: x"];

        yield 'long name' => ['problem' => ContactMessageProblem::NameInvalid, 'name' => str_repeat('ä', 101)];

        yield 'header in the address' => ['problem' => ContactMessageProblem::EmailInvalid, 'email' => "gast@example.org\nBcc: opfer@example.org"];

        yield 'two addresses' => ['problem' => ContactMessageProblem::EmailInvalid, 'email' => 'gast@example.org, opfer@example.org'];

        yield 'address with a name' => ['problem' => ContactMessageProblem::EmailInvalid, 'email' => 'Gast <gast@example.org>'];

        yield 'header in the phone number' => ['problem' => ContactMessageProblem::PhoneInvalid, 'phone' => "0123\rX: y"];

        yield 'long message' => ['problem' => ContactMessageProblem::MessageTooLong, 'message' => str_repeat('ä', 5001)];

        yield 'control character in the message' => ['problem' => ContactMessageProblem::MessageInvalid, 'message' => "Hal\0lo"];
    }
}

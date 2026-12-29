<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Domain\Model;

/**
 * A message of the contact form whose values keep their rules: name,
 * address, and phone number are single lines, so none of them can add a
 * header to the mail.
 */
final readonly class ContactMessage
{
    public const int MAX_NAME_LENGTH = 100;

    public const int MAX_EMAIL_LENGTH = 254;

    public const int MAX_PHONE_LENGTH = 50;

    public const int MAX_MESSAGE_LENGTH = 5000;

    /**
     * @param string $phone empty if the visitor gave none
     */
    private function __construct(
        public string $name,
        public string $email,
        public string $phone,
        public string $message,
    ) {}

    #[\NoDiscard]
    public static function parse(string $name, string $email, string $phone, string $message): ParseContactMessageFailure|self
    {
        $name = trim($name);
        $email = trim($email);
        $phone = trim($phone);
        $message = trim(str_replace(["\r\n", "\r"], "\n", $message));
        $problems = [];
        if ('' === $name) {
            $problems[] = ContactMessageProblem::NameMissing;
        } elseif (!self::isLine($name, self::MAX_NAME_LENGTH)) {
            $problems[] = ContactMessageProblem::NameInvalid;
        }
        if ('' === $email) {
            $problems[] = ContactMessageProblem::EmailMissing;
        } elseif (!self::isLine($email, self::MAX_EMAIL_LENGTH) || false === filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $problems[] = ContactMessageProblem::EmailInvalid;
        }
        if (!self::isLine($phone, self::MAX_PHONE_LENGTH)) {
            $problems[] = ContactMessageProblem::PhoneInvalid;
        }
        if ('' === $message) {
            $problems[] = ContactMessageProblem::MessageMissing;
        } elseif (mb_strlen($message, 'UTF-8') > self::MAX_MESSAGE_LENGTH) {
            $problems[] = ContactMessageProblem::MessageTooLong;
        } elseif (1 !== preg_match('/^[^\x00-\x08\x0B-\x1F\x7F]*$/Du', $message)) {
            $problems[] = ContactMessageProblem::MessageInvalid;
        }

        return [] === $problems ? new self($name, $email, $phone, $message) : new ParseContactMessageFailure($problems);
    }

    /**
     * Whether the text is valid UTF-8 without line breaks and other
     * control characters.
     */
    private static function isLine(string $text, int $maxLength): bool
    {
        return 1 === preg_match('/^[^\p{Cc}\p{Zl}\p{Zp}]*$/Du', $text) && mb_strlen($text, 'UTF-8') <= $maxLength;
    }
}

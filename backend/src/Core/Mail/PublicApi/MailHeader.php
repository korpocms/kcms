<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

/**
 * A header that is added to every mail (ADR 031), such as
 * "BIMI-Selector: v=BIMI1; s=kcms". The name contains only letters,
 * digits, and hyphens and is none of the headers the mail module sets
 * itself; the value is one line of at most 998 bytes. Headers are passed
 * to the transport as name and value, never assembled into header lines,
 * so they cannot inject further headers.
 */
final readonly class MailHeader
{
    public const int MAX_HEADERS = 20;

    private const int MAX_VALUE_BYTES = 998;

    /** The headers the mail module or the mail server set, in lower case. */
    private const array RESERVED = [
        'from', 'to', 'cc', 'bcc', 'reply-to', 'sender', 'subject', 'date', 'message-id', 'return-path',
        'mime-version', 'content-type', 'content-transfer-encoding', 'content-disposition', 'received',
        'dkim-signature', 'authentication-results',
    ];

    private function __construct(
        public string $name,
        public string $value,
    ) {}

    #[\NoDiscard]
    public static function parse(string $name, string $value): ParseMailHeaderFailure|self
    {
        if (1 !== preg_match('/^[A-Za-z0-9-]{1,64}$/', $name)) {
            return ParseMailHeaderFailure::NameInvalid;
        }
        if (in_array(strtolower($name), self::RESERVED, true)) {
            return ParseMailHeaderFailure::NameReserved;
        }
        if ('' === trim($value)
            || strlen($value) > self::MAX_VALUE_BYTES
            || !mb_check_encoding($value, 'UTF-8')
            || 1 === preg_match('/[\x00-\x1F\x7F]/', $value)) {
            return ParseMailHeaderFailure::ValueInvalid;
        }

        return new self($name, $value);
    }
}

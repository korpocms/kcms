<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * One message written by a person to many recipients, such as a circular
 * (ADR 031). It is sent exactly as written, without layout, signature,
 * or footer, from the configured address under the author's name, with
 * the author's address as Reply-To.
 *
 * The subject and the author's name come from user input, so control
 * characters in them are replaced by spaces. The caller checks that the
 * subject is not empty; an empty one, or a feature that is no plain
 * lower-case name, is a bug.
 */
final readonly class BulkMail
{
    public string $authorName;

    public string $subject;

    /**
     * @param string               $authorName  the writer's name, such as "Max Muster"
     * @param Recipient            $replyTo     the writer's address
     * @param list<Recipient>      $recipients  duplicate addresses receive the message once
     * @param list<MailAttachment> $attachments
     * @param string               $feature     the sending feature, for the send log, such as "circulars"
     */
    public function __construct(
        string $authorName,
        public Recipient $replyTo,
        public array $recipients,
        string $subject,
        public string $body,
        public array $attachments,
        public string $feature,
    ) {
        $this->authorName = self::oneLine($authorName);
        $this->subject = self::oneLine($subject);
        if ('' === $this->subject) {
            throw new Unrecoverable('A mail subject is never empty.');
        }
        if (1 !== preg_match('/^[a-z][a-z0-9-]{0,63}$/', $feature)) {
            throw new Unrecoverable(sprintf('Feature names are lower-case names, but "%s" is not.', $feature));
        }
    }

    private static function oneLine(string $text): string
    {
        return trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', $text) ?? '');
    }
}

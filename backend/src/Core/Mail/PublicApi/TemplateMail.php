<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use Kcms\Core\Result\PublicApi\Unrecoverable;

/**
 * A system mail to one recipient (ADR 031): a Latte text template with
 * its readonly state, rendered into the shared layout.
 *
 * The template, the feature, and the subject's wording are fixed by the
 * code that sends the mail; an empty subject or a feature that is no
 * plain lower-case name is a bug. A subject may contain stored values,
 * such as the association's name, so control characters in it are
 * replaced by spaces.
 */
final readonly class TemplateMail
{
    public string $subject;

    /**
     * @param string         $template absolute path of the text template, inside backend/src
     * @param object         $state    the template's state; its public properties are the template's variables
     * @param string         $reason   the footer line that tells the recipient why they receive the mail
     * @param string         $feature  the sending feature, for the send log, such as "access"
     * @param null|Recipient $replyTo  who gets the answers, or null for the sender's address
     */
    public function __construct(
        public Recipient $recipient,
        string $subject,
        public string $template,
        public object $state,
        public string $reason,
        public string $feature,
        public ?Recipient $replyTo = null,
    ) {
        $this->subject = trim(preg_replace('/[\x00-\x1F\x7F]+/', ' ', $subject) ?? '');
        if ('' === $this->subject) {
            throw new Unrecoverable('A mail subject is never empty.');
        }
        if (1 !== preg_match('/^[a-z][a-z0-9-]{0,63}$/', $feature)) {
            throw new Unrecoverable(sprintf('Feature names are lower-case names, but "%s" is not.', $feature));
        }
    }
}

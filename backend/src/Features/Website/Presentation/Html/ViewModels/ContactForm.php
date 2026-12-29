<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Features\Website\Domain\PublicApi\OpenContactFormFailure;

/**
 * What the contact blocks of a page need to know about the request.
 */
final readonly class ContactForm
{
    /**
     * @param string                      $action      the address of the page, which takes the messages
     * @param string                      $token       proves when the form was shown; empty while the form is closed
     * @param null|OpenContactFormFailure $closed      why the form is left out, null if it is not
     * @param null|string                 $sentBlockId the block whose message was just sent
     */
    public function __construct(
        public string $action,
        public string $token,
        public ?OpenContactFormFailure $closed,
        public bool $isPreview = false,
        public ?string $sentBlockId = null,
        public ?ContactReply $reply = null,
    ) {}
}

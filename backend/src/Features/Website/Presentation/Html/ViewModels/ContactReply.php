<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\ViewModels;

use Kcms\Features\Website\Domain\PublicApi\ContactInput;
use Kcms\Features\Website\Domain\PublicApi\ContactProblem;

/**
 * The answer to a message that was not sent: the form again, with the
 * values the visitor entered and what to change.
 */
final readonly class ContactReply
{
    /**
     * @param string               $blockId  the block whose form was sent
     * @param list<ContactProblem> $problems
     * @param null|string          $notice   why the message was not sent, if no value is the reason
     */
    public function __construct(
        public string $blockId,
        public ContactInput $input,
        public array $problems,
        public ?string $notice,
    ) {}
}

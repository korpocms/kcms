<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

use Kcms\Core\Rendering\PublicApi\Html;

/**
 * The form of a contact block.
 */
final readonly class ContactFormState
{
    /**
     * @param string      $token      proves when the form was shown
     * @param string      $honeypotId the ID of the field that people do not see
     * @param null|string $notice     why the last try failed
     * @param bool        $canSend    false in the preview
     */
    public function __construct(
        public string $action,
        public string $blockId,
        public string $token,
        public string $honeypotId,
        public ContactFieldState $name,
        public ContactFieldState $email,
        public ContactFieldState $phone,
        public ContactFieldState $message,
        public ?Html $privacy,
        public ?string $notice,
        public bool $canSend,
    ) {}
}

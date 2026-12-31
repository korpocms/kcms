<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Presentation\Api\Controllers;

use Kcms\Core\Http\PublicApi\Problem;
use Kcms\Features\Circulars\Domain\PublicApi\CircularComposition;
use Kcms\Features\Circulars\Domain\PublicApi\CircularDeliveryStep;
use Kcms\Features\Circulars\Domain\PublicApi\CircularList;
use Kcms\Features\Circulars\Domain\PublicApi\CircularPerson;
use Kcms\Features\Circulars\Domain\PublicApi\CircularSent;
use Kcms\Features\Circulars\Domain\PublicApi\CircularStatus;
use Kcms\Features\Circulars\Domain\PublicApi\SendCircularRefused;
use Kcms\Features\Circulars\Presentation\Api\Models\CircularComposition as ApiCircularComposition;
use Kcms\Features\Circulars\Presentation\Api\Models\CircularListOption;
use Kcms\Features\Circulars\Presentation\Api\Models\CircularMember;
use Kcms\Features\Circulars\Presentation\Api\Models\CircularSendResult;
use Kcms\Features\Circulars\Presentation\Api\Models\CircularSendResultFailure;
use Kcms\Features\Circulars\Presentation\Api\Models\CircularsErrorCode;
use Kcms\Features\Circulars\Presentation\Api\Models\CircularStatusOption;

/**
 * Maps circulars and refused circulars to the API (ADR 032).
 */
final class CircularsModel
{
    private function __construct() {}

    public static function composition(CircularComposition $composition): ApiCircularComposition
    {
        return new ApiCircularComposition(
            array_map(static fn (CircularStatus $status): CircularStatusOption => new CircularStatusOption($status->id, $status->name, $status->memberCount), $composition->statuses),
            array_map(static fn (CircularList $list): CircularListOption => new CircularListOption($list->id, $list->name, $list->description, $list->memberCount), $composition->lists),
            $composition->authorName,
            $composition->replyAddress,
            $composition->mailConfigured,
            $composition->maxFiles,
            $composition->maxTotalBytes,
        );
    }

    public static function sent(CircularSent $sent): CircularSendResult
    {
        $member = static fn (CircularPerson $person): CircularMember => new CircularMember($person->id, $person->name);

        return new CircularSendResult(
            $sent->reachedCount,
            array_map($member, $sent->skipped),
            array_map($member, $sent->notReached),
            null === $sent->failure ? null : new CircularSendResultFailure(match ($sent->failure->step) {
                CircularDeliveryStep::Connect => 'connect',
                CircularDeliveryStep::Authenticate => 'authenticate',
                CircularDeliveryStep::Sender => 'sender',
                CircularDeliveryStep::Recipient => 'recipient',
                CircularDeliveryStep::Message => 'message',
                CircularDeliveryStep::Other => 'other',
            }, $sent->failure->smtpCode),
        );
    }

    public static function refused(SendCircularRefused $refused): Problem
    {
        return match ($refused) {
            SendCircularRefused::DraftInvalid => Problem::businessError(CircularsErrorCode::DraftInvalid->value, 'The circular needs a subject of at most 200 characters, a message, and exactly one of statuses, a Verteiler, and members.'),
            SendCircularRefused::MailNotConfigured => Problem::businessError(CircularsErrorCode::MailNotConfigured->value, 'Mail sending is not set up.'),
            SendCircularRefused::NoRecipients => Problem::businessError(CircularsErrorCode::NoRecipients->value, 'None of the chosen members has an e-mail address.'),
            SendCircularRefused::TooManyFiles => Problem::businessError(CircularsErrorCode::TooManyFiles->value, 'A circular has at most 10 attachments.'),
            SendCircularRefused::FilesTooLarge => Problem::businessError(CircularsErrorCode::FilesTooLarge->value, 'The attachments are larger together than allowed.'),
            SendCircularRefused::FileRefused => Problem::businessError(CircularsErrorCode::FileRefused->value, 'Executable and script files cannot be attached.'),
            SendCircularRefused::SenderAddressMissing => Problem::businessError(CircularsErrorCode::SenderAddressMissing->value, 'You have no e-mail address replies could go to.'),
            SendCircularRefused::UnknownList => Problem::businessError(CircularsErrorCode::UnknownList->value, 'The chosen Verteiler does not exist.'),
            SendCircularRefused::Unavailable => Problem::internalError(),
        };
    }
}

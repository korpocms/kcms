<?php

declare(strict_types=1);

namespace Kcms\Features\Circulars\Domain\Model;

/**
 * The step of delivering a batch that failed.
 */
enum DeliveryStage
{
    case Connect;
    case Authenticate;
    case Sender;
    case Recipient;
    case Message;
    case Other;
}

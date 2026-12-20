<?php

declare(strict_types=1);

namespace Kcms\Core\Mail\PublicApi;

use PHPMailer\PHPMailer\PHPMailer;

// Forbidden: PHPMailer outside Mail/Internal, even in the Mail PublicApi (ARCH-12).
final readonly class Mailer
{
    public function __construct(public PHPMailer $mailer) {}
}

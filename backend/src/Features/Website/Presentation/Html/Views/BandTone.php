<?php

declare(strict_types=1);

namespace Kcms\Features\Website\Presentation\Html\Views;

/**
 * The background of the band that a block lies on.
 */
enum BandTone: string
{
    case Light = 'light';

    case Tinted = 'tinted';

    /** The primary colour of the installation. */
    case Primary = 'primary';

    /**
     * The tone an author chose. Every other choice is automatic, also a
     * missing one of a block stored before the choice existed: it differs
     * from the tone above it.
     *
     * @param null|self $previous the tone above, null for the first block
     */
    public static function after(?self $previous, string $choice): self
    {
        return self::tryFrom($choice) ?? (self::Light === $previous ? self::Tinted : self::Light);
    }
}

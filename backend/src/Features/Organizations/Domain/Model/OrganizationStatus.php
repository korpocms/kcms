<?php

declare(strict_types=1);

namespace Kcms\Features\Organizations\Domain\Model;

/**
 * Whether an organization is aktiv, vertagt, aufgelöst, or fusioniert
 * (PRD 015), as stored.
 */
enum OrganizationStatus: string
{
    case Active = 'active';
    case Suspended = 'suspended';
    case Dissolved = 'dissolved';
    case Merged = 'merged';
}

<?php

declare(strict_types=1);

namespace Kcms\PluginApi;

/**
 * The caller lacks a permission: 401 for a visitor without a session,
 * which a session might grant it, 403 otherwise (ADR 032).
 */
final class PermissionDenied extends PluginError
{
    public function __construct(bool $anonymous)
    {
        parent::__construct($anonymous ? 401 : 403, $anonymous ? 'This operation needs a session.' : 'You do not have the permission for this operation.');
    }
}

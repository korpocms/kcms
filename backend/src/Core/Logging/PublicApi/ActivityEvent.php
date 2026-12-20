<?php

declare(strict_types=1);

namespace Kcms\Core\Logging\PublicApi;

/**
 * An activity event code (ADR 035). Each feature or core module that
 * records activities defines a string-backed enum implementing this
 * interface; the activity view turns the code and its parameters into a
 * sentence from the message catalogue.
 */
interface ActivityEvent extends \BackedEnum {}

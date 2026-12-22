<?php

declare(strict_types=1);

namespace Kcms\Core\Configuration\PublicApi;

/**
 * What is wrong in a configuration file that is not a PHP file returning
 * an array literal.
 */
enum ConfigurationSyntaxError
{
    /** A required part is missing, such as "<?php", "return", a comma, or a closing bracket. */
    case MissingToken;

    /** Something follows the returned array. */
    case CodeAfterArray;

    /** An array key is neither an integer nor a string. */
    case InvalidKey;

    case UnterminatedString;

    /** A double-quoted string contains a variable. */
    case VariableInString;

    /** Something else than a literal: a constant, a function call, or an object. */
    case InvalidValue;
}

<?php

declare(strict_types=1);

namespace Kcms\Features\Packages\Domain\Ports;

/**
 * The cases without data. The first six refuse the target (ADR 024); the
 * others mean it did not deliver.
 */
enum DownloadPackageError implements DownloadPackageFailure
{
    /** The URL is not an absolute http or https URL without credentials. */
    case InvalidUrl;

    /** Plain HTTP where only HTTPS is allowed. */
    case NotHttps;

    /** The target is this instance itself. */
    case OwnOrigin;

    /** The host resolves to a loopback, private, or reserved address. */
    case NonPublicAddress;

    /** The target redirected to another origin. */
    case CrossOriginRedirect;

    /** The target redirected to an invalid location. */
    case InvalidRedirect;

    /** The host does not resolve. */
    case HostNotResolved;

    /** The connection could not be opened. */
    case ConnectionFailed;

    /** The TLS handshake or the certificate check failed. */
    case TlsFailed;

    /** The request took longer than allowed. */
    case TimedOut;

    /** The transfer broke off for another reason. */
    case TransferFailed;

    /** The file is larger than allowed. */
    case TooLarge;

    /** The target file could not be opened for writing. */
    case FileNotOpened;
}

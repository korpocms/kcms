<?php

declare(strict_types=1);

namespace Kcms\Core\Network\PublicApi;

/**
 * The cases without data. The first six refuse the target before or
 * while following it; the others mean it did not deliver.
 */
enum DownloadError implements DownloadFailure
{
    /** The URL is not an absolute http or https URL without credentials. */
    case InvalidUrl;

    /** Plain HTTP to a host that is not allowed as a private host (ADR 024). */
    case NotHttps;

    /** The target is this instance itself (ADR 024). */
    case OwnOrigin;

    /** The host resolves to a loopback, private, or reserved address (ADR 024). */
    case NonPublicAddress;

    /** The target redirected to another origin. */
    case CrossOriginRedirect;

    /** The target redirected to a location that is not an absolute path or a valid URL. */
    case InvalidRedirect;

    /** The host does not resolve. */
    case HostNotResolved;

    /** The target redirected more than HttpClient::MAX_REDIRECTS times. */
    case TooManyRedirects;

    /** The connection could not be opened. */
    case ConnectionFailed;

    /** The TLS handshake or the certificate check failed. */
    case TlsFailed;

    /** The request took longer than allowed. */
    case TimedOut;

    /** The transfer broke off for another reason. */
    case TransferFailed;

    /** The body is larger than allowed. */
    case TooLarge;

    /** The target file cannot be opened for writing. */
    case FileNotOpened;
}

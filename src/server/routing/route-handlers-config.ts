import { X509Certificate } from 'node:crypto';

import { getFromEnv } from '../helpers/env.ts';

const allowedIntegrationCertificates =
  getFromEnv('BFF_INTEGRATIONS_PUBLIC_CERTS_ALLOWED', false)
    ?.split(',')
    .map((certificate) => certificate.trim())
    .filter(Boolean)
    .map(
      (certificate) =>
        new X509Certificate(Buffer.from(certificate, 'base64')).raw
    ) ?? [];

export function getAllowedIntegrationCertificates(): readonly Buffer[] {
  return allowedIntegrationCertificates;
}

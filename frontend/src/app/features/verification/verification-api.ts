interface PublicShipment {
  registration_number: string;
  status: 'registered' | 'delivered';
}

export type VerificationResult =
  | { state: 'ready'; shipment: PublicShipment }
  | { state: 'missing' | 'error' | 'loading' };

export async function verifyShipment(token: string): Promise<VerificationResult> {
  try {
    const response = await fetch('/api/public/verification/' + encodeURIComponent(token), {
      credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
    });
    if (!response.ok) return { state: response.status === 404 ? 'missing' : 'error' };
    return { state: 'ready', shipment: await response.json() };
  } catch {
    return { state: 'error' };
  }
}

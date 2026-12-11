import type { AIProviderCredential, AIProviderId, AppSettingsData, SecretMeta } from '../types';

const ENC_PREFIX = 'enc:v1:';
const MASK_TOKEN = '••••';

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(masterSecret: string): Promise<CryptoKey> {
  const digest = await crypto.subtle.digest('SHA-256', encoder.encode(masterSecret));
  return crypto.subtle.importKey('raw', digest, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

export function isEncryptedSecret(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.startsWith(ENC_PREFIX);
}

export function isMaskedSecretPlaceholder(value: string | undefined | null): boolean {
  return typeof value === 'string' && value.includes(MASK_TOKEN);
}

export function maskSecretValue(plain: string | undefined | null): string {
  const raw = typeof plain === 'string' ? plain.trim() : '';
  if (!raw) return '';
  if (isMaskedSecretPlaceholder(raw)) return raw;
  if (raw.length <= 6) return '••••••';
  if (raw.length <= 12) return `${raw.slice(0, 2)}${MASK_TOKEN}${raw.slice(-2)}`;
  return `${raw.slice(0, 4)}${MASK_TOKEN}${raw.slice(-4)}`;
}

export function mergeSecretField(incoming: string | undefined, existing: string): string {
  if (incoming === undefined) return existing;
  const trimmed = incoming.trim();
  if (!trimmed) return '';
  if (isMaskedSecretPlaceholder(trimmed)) return existing;
  return trimmed;
}

export async function encryptSecretValue(plain: string, masterSecret?: string): Promise<string> {
  const raw = (plain || '').trim();
  if (!raw) return '';
  if (isEncryptedSecret(raw)) return raw;
  const secret = (masterSecret || '').trim();
  if (!secret) return raw;

  const key = await deriveAesKey(secret);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    encoder.encode(raw)
  );
  return `${ENC_PREFIX}${bytesToBase64(iv)}.${bytesToBase64(new Uint8Array(encrypted))}`;
}

export async function decryptSecretValue(stored: string, masterSecret?: string): Promise<string> {
  const raw = (stored || '').trim();
  if (!raw) return '';
  if (!isEncryptedSecret(raw)) return raw;
  const secret = (masterSecret || '').trim();
  if (!secret) return '';

  const payload = raw.slice(ENC_PREFIX.length);
  const dot = payload.indexOf('.');
  if (dot <= 0) return '';

  try {
    const iv = base64ToBytes(payload.slice(0, dot));
    const ct = base64ToBytes(payload.slice(dot + 1));
    const key = await deriveAesKey(secret);
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: iv as BufferSource },
      key,
      ct as BufferSource
    );
    return decoder.decode(plainBuf);
  } catch {
    return '';
  }
}

export function maskSettingsForClient(
  settings: AppSettingsData,
  encryptionActive: boolean
): AppSettingsData {
  const maskedProviderConfigs: Partial<Record<AIProviderId, AIProviderCredential>> = {};
  const aiProvidersMeta: Partial<Record<AIProviderId, boolean>> = {};

  if (settings.aiProviderConfigs) {
    for (const [pid, cred] of Object.entries(settings.aiProviderConfigs) as Array<
      [AIProviderId, AIProviderCredential | undefined]
    >) {
      if (!cred) continue;
      const hasKey = Boolean(cred.apiKey?.trim());
      aiProvidersMeta[pid] = hasKey;
      maskedProviderConfigs[pid] = {
        ...cred,
        apiKey: hasKey ? maskSecretValue(cred.apiKey) : '',
      };
    }
  }

  const hasActiveAiKey = Boolean(settings.aiApiKey?.trim());
  const hasOpenaiTtsKey = Boolean(settings.openaiTtsKey?.trim());
  const hasAzureSpeechKey = Boolean(settings.azureSpeechKey?.trim());
  const hasEnenRemoteToken = Boolean(settings.enenRemoteTtsToken?.trim());

  const secretMeta: SecretMeta = {
    aiApiKey: hasActiveAiKey,
    openaiTtsKey: hasOpenaiTtsKey,
    azureSpeechKey: hasAzureSpeechKey,
    enenRemoteTtsToken: hasEnenRemoteToken,
    aiProviders: aiProvidersMeta,
    encryptionActive,
  };

  return {
    ...settings,
    aiApiKey: hasActiveAiKey ? maskSecretValue(settings.aiApiKey) : '',
    openaiTtsKey: hasOpenaiTtsKey ? maskSecretValue(settings.openaiTtsKey) : '',
    azureSpeechKey: hasAzureSpeechKey ? maskSecretValue(settings.azureSpeechKey) : '',
    enenRemoteTtsToken: hasEnenRemoteToken ? maskSecretValue(settings.enenRemoteTtsToken) : '',
    aiProviderConfigs: maskedProviderConfigs,
    secretMeta,
  };
}

import * as SecureStore from 'expo-secure-store';
import Constants from 'expo-constants';

const CONFIGURED_API_BASE_URL = Constants.expoConfig?.extra?.apiBaseUrl as string;

/** Dev bundles are loaded from Metro, whose host is this machine's current address. Reuse it so a changing LAN IP still reaches the local API. Release builds keep the configured URL. */
function resolveApiBaseUrl(): string {
  if (typeof __DEV__ === 'undefined' || !__DEV__) return CONFIGURED_API_BASE_URL;

  const hostUri = Constants.expoConfig?.hostUri?.replace(/^[a-z][a-z0-9+.-]*:\/\//, '');
  const host = hostUri?.split(':')[0];
  if (!host) return CONFIGURED_API_BASE_URL;

  return CONFIGURED_API_BASE_URL.replace(/^(https?:\/\/)[^/:]+/, `$1${host}`);
}

const API_BASE_URL = resolveApiBaseUrl();
const AUTH_TOKEN_KEY = 'access_token';

type RequestOptions = {
  headers?: Record<string, string>;
  signal?: AbortSignal;
};

/** A failed request whose message can be shown to the user. `status` is unset when the server was not reached. */
export class ApiError extends Error {
  status?: number;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

async function request<T>(path: string, method: string, body?: unknown, options: RequestOptions = {}): Promise<T> {
  const token = options?.headers?.Authorization ? null : await SecureStore.getItemAsync(AUTH_TOKEN_KEY);
  const headers: Record<string, string> = {
    Accept: '*/*',
    ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    ...options.headers,
  };

  if (options.headers?.Authorization) {
    headers.Authorization = options.headers.Authorization;
  } else if (token) {
    headers.Authorization = `Bearer ${token}`;
  } else {
    delete headers.Authorization;
  }

  let response: Response;
  let responseText: string;
  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      method,
      headers,
      signal: options?.signal,
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    responseText = await response.text();
  } catch {
    throw new ApiError('网络连接失败，请检查网络后重试');
  }

  let data: unknown;
  try {
    data = responseText ? JSON.parse(responseText) : undefined;
  } catch {
    data = responseText;
  }

  if (!response.ok) {
    const errorData = data as { detail?: unknown; message?: unknown } | undefined;
    const message = typeof errorData?.detail === 'string'
      ? errorData.detail
      : typeof errorData?.message === 'string'
        ? errorData.message
        : `请求失败 (${response.status})`;
    throw new ApiError(message, response.status);
  }

  return data as T;
}

export const get = <T>(path: string, options?: RequestOptions) => request<T>(path, 'GET', undefined, options);
export const post = <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>(path, 'POST', body, options);
export const patch = <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>(path, 'PATCH', body, options);
export const put = <T>(path: string, body?: unknown, options?: RequestOptions) => request<T>(path, 'PUT', body, options);
const deleteRequest = <T>(path: string, options?: RequestOptions) => request<T>(path, 'DELETE', undefined, options);
export { deleteRequest as delete };

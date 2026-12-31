const HOME = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;

/**
 * While developing, the API runs on the computer that serves the app. Wi-Fi gives that computer a new
 * address now and then, so the address the phone just loaded the app from beats the one in .env.
 */
export function devApiUrl(apiUrl: string, hostUri: string | undefined): string {
  const [, scheme = '', host = '', rest = ''] = /^(https?:\/\/)([^:/]+)(.*)$/.exec(apiUrl) ?? [];
  const computer = hostUri?.split(':')[0] ?? '';
  // Not for a real server, a tunnel, or an emulator that reaches the computer in its own way.
  if (!HOME.test(host) || !HOME.test(computer) || /^(localhost|127\.)/.test(computer))
    return apiUrl;
  return scheme + computer + rest;
}

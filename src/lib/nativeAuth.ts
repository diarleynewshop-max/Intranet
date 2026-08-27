import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { Browser } from '@capacitor/browser';
import { supabase } from './supabase';

/*
  O botao web do Google Identity Services (accounts.google.com/gsi/client) nao
  funciona dentro da WebView do Android: o Google bloqueia autenticacao em
  user-agent embarcado (erro 403 disallowed_useragent). Por isso o espaco do
  botao aparecia no APK mas nenhuma conta era oferecida.

  No app nativo usamos o fluxo OAuth do proprio Supabase aberto em Chrome
  Custom Tab e voltamos para o app via deep link com o esquema do pacote.
  Esse caminho nao exige client Android no Google Cloud nem SHA-1 fixo, o que
  importa aqui porque o APK e assinado com a chave de debug gerada pelo runner
  do GitHub Actions a cada build.
*/

export const NATIVE_AUTH_REDIRECT = 'com.orbita.intranet://auth/callback';

export const isNativeApp = () => Capacitor.isNativePlatform();

function parseAuthParams(url: string) {
  const parsed = new URL(url);
  const hash = new URLSearchParams(parsed.hash.replace(/^#/, ''));

  return {
    code: parsed.searchParams.get('code'),
    accessToken: hash.get('access_token'),
    refreshToken: hash.get('refresh_token'),
    error:
      parsed.searchParams.get('error_description') ||
      parsed.searchParams.get('error') ||
      hash.get('error_description') ||
      hash.get('error'),
  };
}

/** Troca o retorno do deep link por uma sessao Supabase. */
export async function completeNativeAuthFromUrl(url: string): Promise<boolean> {
  if (!url.startsWith(NATIVE_AUTH_REDIRECT)) return false;

  const { code, accessToken, refreshToken, error } = parseAuthParams(url);

  try {
    if (error) throw new Error(error);

    if (accessToken && refreshToken) {
      const { error: sessionErr } = await supabase.auth.setSession({
        access_token: accessToken,
        refresh_token: refreshToken,
      });
      if (sessionErr) throw sessionErr;
      return true;
    }

    if (code) {
      const { error: exchangeErr } = await supabase.auth.exchangeCodeForSession(code);
      if (exchangeErr) throw exchangeErr;
      return true;
    }

    throw new Error('Google nao retornou credencial de login.');
  } finally {
    // O Custom Tab fica por cima do app depois do redirect; fechamos sempre.
    await Browser.close().catch(() => undefined);
  }
}

/**
 * Registra o listener de deep link. Devolve a funcao de remocao.
 * Precisa existir antes de abrir o Custom Tab.
 */
export function listenNativeAuthCallback(onError: (message: string) => void) {
  if (!isNativeApp()) return () => undefined;

  const handle = App.addListener('appUrlOpen', async ({ url }) => {
    try {
      await completeNativeAuthFromUrl(url);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Erro ao concluir o login com o Google.');
    }
  });

  return () => {
    handle.then((listener) => listener.remove()).catch(() => undefined);
  };
}

/** Abre o consentimento do Google no navegador do sistema. */
export async function startNativeGoogleSignIn() {
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo: NATIVE_AUTH_REDIRECT,
      skipBrowserRedirect: true,
      queryParams: { prompt: 'select_account' },
    },
  });

  if (error) throw error;
  if (!data?.url) throw new Error('Supabase nao devolveu a URL de autorizacao do Google.');

  await Browser.open({ url: data.url, presentationStyle: 'popover' });
}

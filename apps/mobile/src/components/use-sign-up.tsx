import type { SignUpResult } from '@miy/shared';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { api, errorCode, getErrorMessage } from '@/lib/api';
import { SignUpError } from '@/lib/sign-up';
import { Sheet } from './sheet';
import { Button, Txt } from './ui';

interface Request {
  way: 'google' | 'email/sign-in' | 'email/verify' | 'phone/verify';
  body: object;
  keep?: 'phone' | 'account';
}

/** Finishes any way of signing up. When there are two plans, it asks which one to keep. */
export function useSignUp() {
  const { t } = useTranslation();
  const router = useRouter();
  const client = useQueryClient();
  const [asking, setAsking] = useState<Request | null>(null);
  const [note, setNote] = useState('');
  const fail = (error: unknown) =>
    setNote(error instanceof SignUpError ? error.message : getErrorMessage(error));

  const send = useMutation({
    mutationFn: async ({ way, body, keep }: Request) =>
      (await api.post<SignUpResult>(`/auth/${way}`, { ...body, agreed: true, keep })).data,
    onMutate: () => setNote(''),
    onSuccess: () => {
      setAsking(null);
      // The plan may be another one now, so nothing old may stay on screen.
      client.clear();
      if (router.canDismiss()) router.dismissAll();
      router.replace('/');
    },
    onError: (error, request) => {
      if (errorCode(error) === 'TWO_PLANS') setAsking(request);
      else {
        setAsking(null);
        fail(error);
      }
    },
  });
  const keep = (which: 'phone' | 'account') => asking && send.mutate({ ...asking, keep: which });
  const sheet = (
    <Sheet open={!!asking} title={t('signUp.twoTitle')} onClose={() => setAsking(null)}>
      <Txt>{t('signUp.twoText')}</Txt>
      <Button
        label={t('signUp.keepPhone')}
        busy={send.isPending && send.variables.keep === 'phone'}
        disabled={send.isPending}
        onPress={() => keep('phone')}
      />
      <Button
        kind="soft"
        label={t('signUp.keepAccount')}
        busy={send.isPending && send.variables.keep === 'account'}
        disabled={send.isPending}
        onPress={() => keep('account')}
      />
    </Sheet>
  );
  return { finish: send.mutate, busy: send.isPending, note, setNote, fail, sheet };
}

/** Asks for a code and remembers where it went. */
export function useSendCode(kind: 'email' | 'phone', fail: (error: unknown) => void) {
  const [sentTo, setSentTo] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (to: string) => {
    setBusy(true);
    try {
      await api.post(`/auth/${kind}/start`, { [kind]: to });
      setSentTo(to);
      return true;
    } catch (error) {
      fail(error);
      return false;
    } finally {
      setBusy(false);
    }
  };
  return { sentTo, busy, send, forget: () => setSentTo('') };
}

import type { AreaView } from '@miy/shared';
import * as Location from 'expo-location';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { mapWorks, PinMap, type Point } from '@/components/pin-map';
import { Button, Icon, Line, Link, RoundButton, Txt } from '@/components/ui';
import { getErrorMessage } from '@/lib/api';
import { nearArea, useAreas, useMe, useSetLocation } from '@/lib/queries';
import { useDraft } from '@/stores/draft-store';
import { color, face, PAD, radius } from '@/theme';

const CENTRE: Point = { lat: 12.9716, lng: 77.5946 };

/** Finds the person like Zepto does, and lets them search or move the pin. It never asks for a pincode. */
export default function LocationScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const inset = useSafeAreaInsets();
  const { next } = useLocalSearchParams<{ next?: string }>();
  const me = useMe();
  const saved = me.data?.area ?? null;
  const [picked, setPicked] = useState<AreaView | null>(null);
  /** Where the pin is, even before or without a name for it. */
  const [point, setPoint] = useState<Point | null>(null);
  const [naming, setNaming] = useState(false);
  const [failed, setFailed] = useState(false);
  const place = point ? picked : saved;
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [typing, setTyping] = useState(false);
  const [note, setNote] = useState('');
  const [finding, setFinding] = useState(false);
  const areas = useAreas(query);
  const save = useSetLocation();
  const asked = useRef(false);
  const turn = useRef(0);

  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 250);
    return () => clearTimeout(timer);
  }, [text]);

  /** Names a point. Only the newest answer counts, however slowly older ones arrive. */
  const goTo = async (at: Point) => {
    const mine = ++turn.current;
    setPoint(at);
    setNaming(true);
    setFailed(false);
    try {
      const { area } = await nearArea(at);
      if (mine !== turn.current) return;
      setPicked(area);
      setNote(area ? '' : t('location.outside'));
    } catch (error) {
      if (mine !== turn.current) return;
      setPicked(null);
      setNote(getErrorMessage(error));
      setFailed(true);
    } finally {
      if (mine === turn.current) setNaming(false);
    }
  };
  const detect = async () => {
    setFinding(true);
    setNote('');
    setFailed(false);
    try {
      const { granted } = await Location.requestForegroundPermissionsAsync();
      if (!granted) return setNote(t('location.denied'));
      const known = await Location.getLastKnownPositionAsync({ maxAge: 5 * 60_000 }).catch(
        () => null,
      );
      const found =
        known ??
        (await Promise.race([
          Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
          new Promise<never>((_, fail) => setTimeout(() => fail(new Error('slow')), 12_000)),
        ]));
      await goTo({ lat: found.coords.latitude, lng: found.coords.longitude });
    } catch {
      setNote(t('location.failed'));
    } finally {
      setFinding(false);
    }
  };
  useEffect(() => {
    // The first time, look by itself. When changing, wait to be asked.
    if (next !== 'questions' || asked.current) return;
    asked.current = true;
    void detect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const confirm = () => {
    if (!place) return;
    save.mutate(
      { lat: place.lat, lng: place.lng },
      {
        onSuccess: () => {
          if (next === 'questions')
            router.replace({
              pathname: '/question/[n]',
              params: { n: String(Math.min(useDraft.getState().reached || 1, 14)) },
            });
          else router.back();
        },
        onError: (error) => setNote(getErrorMessage(error)),
      },
    );
  };
  const listing = typing || !mapWorks;
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      style={{
        flex: 1,
        backgroundColor: color.white,
        paddingTop: Platform.OS === 'ios' ? 16 : inset.top + 8,
      }}
    >
      <View style={{ paddingHorizontal: PAD, gap: 10 }}>
        <RoundButton
          icon="back"
          label={t('common.back')}
          fill={color.mist}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
        />
        <Txt as="head">{t('location.title')}</Txt>
        <Txt tone={color.ink2}>{t('location.help')}</Txt>
        <View
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            gap: 8,
            borderWidth: 1.5,
            borderColor: '#8A958E',
            borderRadius: 18,
            paddingHorizontal: 14,
          }}
        >
          <Icon name="search" tone={color.ink2} />
          <TextInput
            value={text}
            onChangeText={setText}
            onFocus={() => setTyping(true)}
            placeholder={t('location.search')}
            placeholderTextColor={color.ink2}
            accessibilityLabel={t('location.search')}
            autoCorrect={false}
            returnKeyType="search"
            style={{
              flex: 1,
              minHeight: 54,
              fontFamily: face.text,
              fontSize: 16,
              color: color.ink,
            }}
          />
          {text || (typing && mapWorks) ? (
            <RoundButton
              icon="close"
              size={36}
              label={t('common.close')}
              onPress={() => {
                setText('');
                setTyping(false);
                Keyboard.dismiss();
              }}
            />
          ) : null}
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => void detect()}
          disabled={finding}
          style={{ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 50 }}
        >
          {finding ? (
            <ActivityIndicator color={color.deep} />
          ) : (
            <Icon name="target" tone={color.deep} />
          )}
          <Txt as="name" tone={color.deep}>
            {finding ? t('location.detecting') : t('location.detect')}
          </Txt>
        </Pressable>
        {note ? (
          <Txt as="strong" tone={color.red} accessibilityLiveRegion="polite">
            {note}
          </Txt>
        ) : null}
        {failed && point ? (
          <Link
            icon="repeat"
            label={t('common.retry')}
            onPress={() => {
              setNote('');
              void goTo(point);
            }}
          />
        ) : null}
      </View>

      {listing ? (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingHorizontal: PAD, paddingVertical: 8 }}
        >
          {!query ? (
            <Txt as="name" style={{ marginBottom: 4 }}>
              {t('location.popular')}
            </Txt>
          ) : null}
          {areas.isError ? (
            <>
              <Txt tone={color.red}>{getErrorMessage(areas.error)}</Txt>
              <Link icon="repeat" label={t('common.retry')} onPress={() => void areas.refetch()} />
            </>
          ) : null}
          {areas.data?.map((area) => (
            <View key={`${area.name}${area.lat}`}>
              <Pressable
                accessibilityRole="button"
                onPress={() => {
                  turn.current++;
                  setPicked(area);
                  setPoint({ lat: area.lat, lng: area.lng });
                  setNaming(false);
                  setFailed(false);
                  setNote('');
                  setText('');
                  setTyping(false);
                  Keyboard.dismiss();
                }}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 }}
              >
                <Icon name="pin" tone={place?.name === area.name ? color.deep : color.ink2} />
                <Txt as="strong" style={{ flex: 1 }}>
                  {area.name}
                </Txt>
                {place?.name === area.name ? <Icon name="check" tone={color.deep} /> : null}
              </Pressable>
              <Line />
            </View>
          ))}
          {areas.data && !areas.data.length ? <Txt>{t('location.none')}</Txt> : null}
          <Txt as="small" style={{ marginTop: 14 }}>
            {t('location.credit')}
          </Txt>
        </ScrollView>
      ) : (
        <View style={{ flex: 1, marginTop: 6 }}>
          <PinMap at={point ?? saved ?? CENTRE} onMove={(at) => void goTo(at)} />
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              top: 12,
              alignSelf: 'center',
              backgroundColor: color.ink,
              borderRadius: radius.full,
              paddingHorizontal: 16,
              paddingVertical: 8,
            }}
          >
            <Txt as="small" tone={color.white}>
              {t('location.drag')}
            </Txt>
          </View>
        </View>
      )}

      <View
        style={{
          paddingHorizontal: PAD,
          paddingTop: 12,
          paddingBottom: inset.bottom + 14,
          gap: 10,
        }}
      >
        {place ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Icon name="pin" tone={color.deep} />
            <Txt as="name" style={{ flex: 1 }} accessibilityLiveRegion="polite">
              {t('location.here', { area: place.name })}
            </Txt>
          </View>
        ) : null}
        <Button
          label={t('location.confirm')}
          onPress={confirm}
          disabled={!place || naming}
          busy={save.isPending}
        />
      </View>
    </KeyboardAvoidingView>
  );
}
